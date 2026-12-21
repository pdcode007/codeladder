import { ai, db, github, log } from "../clients.ts";
import { env } from "../env.ts";

const LABELS = ["good first issue", "good-first-issue", "help wanted"];

/** F6: pull open good-first issues from curated repos, tag skills, record repo responsiveness. */
export async function syncIssues(data: { repo?: string }): Promise<string> {
  const repos = data.repo ? [data.repo] : env.curatedRepos;
  if (!repos.length) return "No repos: set CURATED_REPOS=owner/name,owner/name";
  const known = (await db().skill.findMany({ select: { name: true } })).map((s) => s.name);
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  let total = 0;

  for (const full of repos) {
    const [owner, repo] = full.split("/");
    try {
      const meta = await github.rest.repos.get({ owner, repo });
      const merges = await github.rest.search.issuesAndPullRequests({ q: `repo:${full} is:pr is:merged merged:>=${since}`, per_page: 1 });
      const seen = new Set<number>();
      for (const label of LABELS) {
        const issues = await github.paginate(github.rest.issues.listForRepo, { owner, repo, state: "open", labels: label, per_page: 100 });
        for (const i of issues) {
          if (i.pull_request || seen.has(i.number) || i.assignee) continue;
          seen.add(i.number);
          const tags = await ai("/issues/tag", { title: i.title, body: (i.body ?? "").slice(0, 4000), repoLanguage: meta.data.language ?? "", knownSkills: known }).catch(() => ({ skills: meta.data.language ? [meta.data.language] : [] }));
          const row = {
            title: i.title,
            body: (i.body ?? "").slice(0, 20_000),
            labels: i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean),
            skills: tags.skills,
            language: meta.data.language ?? "",
            url: i.html_url,
            comments: i.comments,
            repoMergesLast30d: merges.data.total_count,
            lastSynced: new Date(),
          };
          await db().liveIssue.upsert({ where: { repo_issueNumber: { repo: full, issueNumber: i.number } }, create: { repo: full, issueNumber: i.number, ...row }, update: row });
          total++;
        }
      }
      // Issues that are closed or lost the label disappear from the list.
      const removed = await db().liveIssue.deleteMany({ where: { repo: full, issueNumber: { notIn: [...seen] } } });
      log("sync-issues", `${full}: ${seen.size} open, ${removed.count} removed, ${merges.data.total_count} merges in 30 days`);
    } catch (e) {
      log("sync-issues", `${full} failed: ${e instanceof Error ? e.message : e}`);
    }
  }
  return `Synced ${total} issues from ${repos.length} repos`;
}
