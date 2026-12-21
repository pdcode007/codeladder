import type { BotCheck, Role, SessionUser } from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { githubApp } from "../github";
import { db } from "../prisma";
import { startExplainBack } from "./explainBack";
import { notify } from "./notifications";

/* Minimal shapes of the GitHub webhook payloads we read. */
interface Repo { full_name: string; html_url: string; language?: string | null }
interface GhUser { login: string; id: number }
interface PullRequest {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  merged: boolean;
  merged_at: string | null;
  user: GhUser;
  head: { ref: string };
  commits_url: string;
}
interface Payload {
  action?: string;
  repository?: Repo;
  installation?: { id: number };
  sender?: GhUser;
  forkee?: Repo & { owner: GhUser };
  pull_request?: PullRequest;
  commits?: { message: string; author: { username?: string; name: string } }[];
  ref?: string;
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

async function userByLogin(login: string) {
  return db().user.findFirst({ where: { githubUsername: { equals: login, mode: "insensitive" } } });
}

function asSession(u: { id: string; name: string | null; githubUsername: string | null; role: string }): SessionUser {
  return { id: u.id, name: u.name ?? u.githubUsername ?? "Student", username: u.githubUsername ?? u.id, role: u.role as Role };
}

/**
 * Entry point for POST /api/webhooks/github (signature already verified).
 * Returns a short description of what was done, for logs.
 */
export async function handleGithubEvent(event: string, payload: Payload): Promise<string> {
  if (env.useMocks) return "ignored (mock mode)";
  const repo = payload.repository?.full_name ?? "";

  if (event === "ping") return "pong";
  if (event === "fork" && same(repo, env.skillCheckRepo)) return skillCheckStep(payload.forkee!.owner.login, ["fork"], payload.forkee!.full_name);
  if (event === "pull_request" && payload.pull_request) {
    const pr = payload.pull_request;
    if (same(repo, env.skillCheckRepo) && payload.action === "opened") {
      return skillCheckStep(pr.user.login, ["fork", "clone", "branch", "edit", "commit", "pr"]);
    }
    if (same(repo, env.sandboxRepo) && (payload.action === "opened" || payload.action === "synchronize" || payload.action === "edited")) {
      return sandboxReview(payload);
    }
    if (payload.action === "closed" && pr.merged) return mergedPr(payload);
    if (payload.action === "opened") return teamActivity(repo, { kind: "pr", title: pr.title, author: pr.user.login, state: "open", number: pr.number });
  }
  if (event === "push" && payload.commits?.length) {
    const results: string[] = [];
    for (const c of payload.commits) results.push(await teamActivity(repo, { kind: "commit", title: c.message.split("\n")[0].slice(0, 200), author: c.author.username ?? c.author.name, state: "", number: null }));
    return results.find((r) => r !== "not a team repo") ?? "not a team repo";
  }
  return `ignored ${event}${payload.action ? `.${payload.action}` : ""}`;
}

/* ------------------------------------------------------------------ F2 skill check */

async function skillCheckStep(login: string, stepIds: string[], forkRepo?: string): Promise<string> {
  const u = await userByLogin(login);
  if (!u) return `skill check: unknown user ${login}`;
  const check = await db().skillCheck.findFirst({ where: { studentId: u.id, completedAt: null }, orderBy: { startedAt: "desc" } });
  if (!check) return "skill check: no active check";
  const steps = (check.steps as unknown as { id: string; done: boolean; seconds: number | null }[]) ?? [];
  const elapsed = Math.round((Date.now() - check.startedAt.getTime()) / 1000);
  let prev = steps.filter((s) => s.done).reduce((n, s) => n + (s.seconds ?? 0), 0);
  for (const s of steps) {
    if (stepIds.includes(s.id) && !s.done) {
      s.done = true;
      s.seconds = Math.max(1, Math.round((elapsed - prev) / stepIds.filter((id) => steps.find((x) => x.id === id && !x.done) || id === s.id).length));
      prev += s.seconds;
    }
  }
  await db().skillCheck.update({ where: { id: check.id }, data: { steps: steps as unknown as object, ...(forkRepo ? { forkRepo } : {}) } });
  return `skill check: ${stepIds.join(",")} done for ${login}`;
}

/* ------------------------------------------------------------------ F4 sandbox bot */

async function sandboxReview(payload: Payload): Promise<string> {
  const pr = payload.pull_request!;
  const app = githubApp();
  if (!app || !payload.installation) return "sandbox: GitHub App not configured";
  const octokit = await app.getInstallationOctokit(payload.installation.id);
  const [owner, name] = payload.repository!.full_name.split("/");
  const commits = await octokit.request("GET /repos/{owner}/{repo}/pulls/{pull_number}/commits", { owner, repo: name, pull_number: pr.number, per_page: 50 });
  const review = await aiPost("/sandbox/review", {
    prTitle: pr.title,
    prBody: pr.body ?? "",
    branch: pr.head.ref,
    commitMessages: commits.data.map((c) => c.commit.message),
    authorName: pr.user.login,
  });
  await octokit.request("POST /repos/{owner}/{repo}/issues/{issue_number}/comments", { owner, repo: name, issue_number: pr.number, body: review.comment });
  const u = await userByLogin(pr.user.login);
  await db().sandboxReview.create({
    data: { studentId: u?.id ?? null, prNumber: pr.number, prTitle: pr.title, branch: pr.head.ref, url: pr.html_url, checks: review.checks as unknown as BotCheck[] as unknown as object, comment: review.comment },
  });
  return `sandbox: reviewed #${pr.number}`;
}

/* ------------------------------------------------------------------ merged PRs → evidence, explain-back, milestones */

async function mergedPr(payload: Payload): Promise<string> {
  const pr = payload.pull_request!;
  const repo = payload.repository!;
  const out: string[] = [];
  out.push(await teamActivity(repo.full_name, { kind: "pr", title: pr.title, author: pr.user.login, state: "merged", number: pr.number }));

  // Milestone linking: "Milestone: <title>" in the PR body marks it done with the PR as evidence.
  const ms = pr.body?.match(/milestone:\s*(.+)/i)?.[1]?.trim();
  if (ms) {
    const team = await db().team.findFirst({ where: { repoUrl: { contains: repo.full_name, mode: "insensitive" } } });
    if (team) {
      const m = await db().milestone.findFirst({ where: { teamId: team.id, title: { equals: ms, mode: "insensitive" } } });
      if (m) {
        await db().milestone.update({ where: { id: m.id }, data: { status: "done", evidenceUrl: pr.html_url } });
        out.push(`milestone "${m.title}" done`);
      }
    }
  }

  const u = await userByLogin(pr.user.login);
  if (!u || u.role !== "student") return out.concat(`author ${pr.user.login} is not a student`).join("; ");

  const skills: string[] = [];
  if (repo.language) {
    const tagged = await aiPost("/issues/tag", { title: pr.title, body: pr.body ?? "", repoLanguage: repo.language ?? "", knownSkills: [] }).catch(() => ({ skills: [repo.language!] }));
    skills.push(...tagged.skills);
  }
  const c = await db().contribution.upsert({
    where: { repo_prNumber: { repo: repo.full_name, prNumber: pr.number } },
    create: { studentId: u.id, repo: repo.full_name, prNumber: pr.number, title: pr.title, url: pr.html_url, status: "merged", skills, mergedAt: pr.merged_at ? new Date(pr.merged_at) : new Date() },
    update: { status: "merged", mergedAt: pr.merged_at ? new Date(pr.merged_at) : new Date() },
  });
  const skill = skills.length ? await db().skill.findFirst({ where: { OR: [{ name: { in: skills } }, { aliases: { hasSome: skills.map((s) => s.toLowerCase()) } }] } }) : null;
  if (skill) await db().evidence.create({ data: { studentId: u.id, skillId: skill.id, type: "pr", title: `Merged ${repo.full_name}#${pr.number} — ${pr.title}`, url: pr.html_url } });
  await notify(u.id, { kind: "pr_merged", title: "PR merged 🎉", body: `${repo.full_name}#${pr.number} was merged. Answer 3 quick questions to verify the skill.`, href: "/student/explainback" });
  try {
    const eb = await startExplainBack(asSession(u), { sourceType: "pr", sourceId: c.id });
    out.push(`explain-back ${eb.id}`);
  } catch (e) {
    out.push(`explain-back not started: ${e instanceof Error ? e.message : e}`);
  }
  return out.join("; ");
}

/* ------------------------------------------------------------------ F17/F18 team activity */

async function teamActivity(repo: string, a: { kind: "pr" | "commit"; title: string; author: string; state: string; number: number | null }): Promise<string> {
  if (!repo) return "not a team repo";
  const team = await db().team.findFirst({ where: { repoUrl: { contains: repo, mode: "insensitive" } } });
  if (!team) return "not a team repo";
  await db().teamActivity.create({ data: { teamId: team.id, ...a } });
  return `team ${team.name}: ${a.kind}`;
}
