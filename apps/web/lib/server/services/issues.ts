import * as M from "@codeladder/mock";
import type { IssueWorkspace, LiveIssue, RepoFile, SessionUser } from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { notFound } from "../errors";
import { db } from "../prisma";
import { getGaps, loadSkills } from "./student";

const CHECKLIST = [
  "Read the issue and the CONTRIBUTING guide",
  "Comment on the issue to say you're working on it",
  "Fork the repo and create a branch",
  "Make the change and add a test",
  "Open a PR that links the issue (\"Fixes #…\")",
  "Respond to review",
];

/** GET /issues — good-first issues ranked by the student's skills and gaps (F6). */
export async function listIssues(user: SessionUser): Promise<LiveIssue[]> {
  if (env.useMocks) return M.liveIssues;

  const rows = await db().liveIssue.findMany({ orderBy: { lastSynced: "desc" }, take: 200 });
  if (!rows.length) return [];
  const [skills, gaps] = await Promise.all([loadSkills(user.id), getGaps(user)]);
  const ranked = await aiPost(
    "/match/issues",
    {
      student: { skills: skills.map((s) => ({ name: s.name, level: s.level, verified: s.verified })), gaps: gaps.gaps.map((g) => g.name) },
      issues: rows.map((r) => ({ id: r.id, title: r.title, skills: r.skills, language: r.language, recentMerges: r.repoMergesLast30d })),
    },
    { userId: user.id },
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ranked.ranked.flatMap((r) => {
    const row = byId.get(r.id);
    if (!row) return [];
    return [{
      id: row.id,
      repo: row.repo,
      issueNumber: row.issueNumber,
      title: row.title,
      body: row.body,
      labels: row.labels,
      skills: row.skills,
      language: row.language,
      url: row.url,
      matchPercent: r.matchPercent,
      reason: r.reason,
      closesGap: r.closesGap ?? null,
      repoResponsiveness: r.repoResponsiveness,
      comments: row.comments,
      lastSynced: row.lastSynced.toISOString(),
    }];
  });
}

/** Rebuild files from indexed chunks (pre-indexed repos, H9). */
export async function filesFromIndex(repo: string): Promise<RepoFile[]> {
  const chunks = await db().codeChunk.findMany({ where: { repo, kind: "code" }, orderBy: [{ path: "asc" }, { startLine: "asc" }], take: 2000 });
  const byPath = new Map<string, string[]>();
  for (const c of chunks) {
    const lines = byPath.get(c.path) ?? [];
    c.content.split("\n").forEach((l, i) => (lines[c.startLine - 1 + i] = l));
    byPath.set(c.path, lines);
  }
  return [...byPath.entries()].map(([path, lines]) => ({
    path,
    language: path.split(".").pop() === "py" ? "python" : path.endsWith(".ts") || path.endsWith(".tsx") ? "typescript" : path.endsWith(".md") ? "markdown" : path.split(".").pop() ?? "text",
    content: Array.from(lines, (l) => l ?? "").join("\n"),
  }));
}

/** GET /issues/:id — issue text, contribution checklist, file tree + code. */
export async function getIssueWorkspace(user: SessionUser, id: string): Promise<IssueWorkspace> {
  if (env.useMocks) {
    const issue = M.liveIssues.find((i) => i.id === id);
    if (!issue) throw notFound("Issue");
    return { issue, checklist: CHECKLIST.map((label, i) => ({ id: `c${i}`, label, done: i < 1 })), tree: M.repoTree, files: M.repoFiles };
  }
  const all = await listIssues(user);
  const issue = all.find((i) => i.id === id);
  if (!issue) throw notFound("Issue");
  const files = await filesFromIndex(issue.repo);
  return { issue, checklist: CHECKLIST.map((label, i) => ({ id: `c${i}`, label, done: false })), tree: M.buildTree(files), files };
}
