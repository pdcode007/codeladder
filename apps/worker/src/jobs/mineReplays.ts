import type { Difficulty } from "@codeladder/types";
import { ai, db, github, log } from "../clients.ts";
import { env } from "../env.ts";

const MAX_LINES = 50;
const TEST_RE = /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[jt]sx?$|_test\.(py|go)$|(^|\/)test_[^/]+\.py$/;

interface PrNode {
  number: number;
  title: string;
  additions: number;
  deletions: number;
  mergeCommit: { oid: string; parents: { nodes: { oid: string }[] } } | null;
  closingIssuesReferences: { nodes: { number: number; title: string; body: string }[] };
  files: { nodes: { path: string; additions: number; deletions: number }[] } | null;
}

const QUERY = `query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    primaryLanguage { name }
    pullRequests(states: MERGED, first: 50, after: $cursor, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title additions deletions
        mergeCommit { oid parents(first: 1) { nodes { oid } } }
        closingIssuesReferences(first: 1) { nodes { number title body } }
        files(first: 30) { nodes { path additions deletions } }
      }
    }
  }
}`;

function testCommandFor(language: string): string {
  const l = language.toLowerCase();
  if (l === "python") return "pytest -q";
  if (l === "go") return "go test ./...";
  if (l === "rust") return "cargo test";
  if (l === "java") return "mvn -q test";
  return "npm test --silent";
}

function difficultyFor(lines: number, files: number): Difficulty {
  if (lines <= 12 && files <= 2) return "Easy";
  if (lines <= 30) return "Medium";
  return "Hard";
}

/**
 * F5 mining: merged PRs that close an issue, change < 50 lines and touch a test.
 * Saves the issue text, the parent commit, a snapshot of the changed files at that commit and the real diff.
 * The Docker image for running tests is built separately (see services/ai/README.md → Replay images).
 */
export async function mineReplays(data: { repo?: string; limit?: number }): Promise<string> {
  const repos = data.repo ? [data.repo] : [...env.curatedRepos, ...env.demoRepos];
  if (!repos.length) return "No repos: set CURATED_REPOS or DEMO_REPOS";
  const known = (await db().skill.findMany({ select: { name: true } })).map((s) => s.name);
  let saved = 0;

  for (const full of repos) {
    const [owner, name] = full.split("/");
    let cursor: string | null = null;
    let found = 0;
    for (let page = 0; page < 4 && found < (data.limit ?? 5); page++) {
      const res: { repository: { primaryLanguage: { name: string } | null; pullRequests: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: PrNode[] } } } = await github.graphql(QUERY, { owner, name, cursor });
      const language = res.repository.primaryLanguage?.name ?? "";
      for (const pr of res.repository.pullRequests.nodes) {
        const issue = pr.closingIssuesReferences.nodes[0];
        const files = pr.files?.nodes ?? [];
        const parent = pr.mergeCommit?.parents.nodes[0]?.oid;
        if (!issue || !parent || pr.additions + pr.deletions >= MAX_LINES || !files.some((f) => TEST_RE.test(f.path))) continue;
        try {
          const diff = String((await github.request("GET /repos/{owner}/{repo}/pulls/{pull_number}", { owner, repo: name, pull_number: pr.number, mediaType: { format: "diff" } })).data);
          const snapshot: { path: string; language: string; content: string }[] = [];
          for (const f of files) {
            try {
              const r = await github.rest.repos.getContent({ owner, repo: name, path: f.path, ref: parent });
              if (!Array.isArray(r.data) && r.data.type === "file" && "content" in r.data) snapshot.push({ path: f.path, language: f.path.split(".").pop() ?? "", content: Buffer.from(r.data.content, "base64").toString("utf8") });
            } catch {
              // File added by the PR: the student starts without it.
            }
          }
          const tags = await ai("/issues/tag", { title: issue.title, body: (issue.body ?? "").slice(0, 4000), repoLanguage: language, knownSkills: known }).catch(() => ({ skills: [language] }));
          const lines = pr.additions + pr.deletions;
          const srcFiles = files.filter((f) => !TEST_RE.test(f.path)).map((f) => f.path);
          const row = {
            repo: full,
            issueNumber: issue.number,
            title: issue.title,
            body: (issue.body ?? "").slice(0, 20_000),
            language,
            fixPrNumber: pr.number,
            parentCommit: parent,
            filesChanged: files.map((f) => f.path),
            difficulty: difficultyFor(lines, files.length),
            skills: tags.skills,
            estimatedMinutes: Math.min(90, 15 + lines * 2),
            testCommand: testCommandFor(language),
            hints: [
              `Start in ${srcFiles[0] ?? files[0].path}.`,
              `Read the test that changed: ${files.find((f) => TEST_RE.test(f.path))?.path}.`,
              `The real fix changed about ${lines} lines across ${files.length} files.`,
            ],
            realDiff: diff,
            files: snapshot,
          };
          const id = `rp-${full.replace(/[^\w]+/g, "-")}-${issue.number}`.toLowerCase();
          await db().replayIssue.upsert({ where: { repo_issueNumber: { repo: full, issueNumber: issue.number } }, create: { id, ...row }, update: row });
          found++;
          saved++;
          log("mine-replays", `${full}#${issue.number} via PR #${pr.number} (${lines} lines)`);
        } catch (e) {
          log("mine-replays", `${full} PR #${pr.number} skipped: ${e instanceof Error ? e.message : e}`);
        }
      }
      if (!res.repository.pullRequests.pageInfo.hasNextPage) break;
      cursor = res.repository.pullRequests.pageInfo.endCursor;
    }
  }
  return `Saved ${saved} replay issues`;
}
