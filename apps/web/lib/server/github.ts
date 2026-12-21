import { createHmac, timingSafeEqual } from "node:crypto";
import { App, Octokit } from "octokit";
import { env } from "./env";

let app: App | null = null;

/** GitHub App (read-only + issue comments on the sandbox repo). Null when not configured. */
export function githubApp(): App | null {
  if (!env.githubAppId || !env.githubAppPrivateKey) return null;
  app ??= new App({ appId: env.githubAppId, privateKey: env.githubAppPrivateKey });
  return app;
}

/** Plain REST client for public data (uses GITHUB_TOKEN when set for higher rate limits). */
export function publicOctokit(): Octokit {
  return new Octokit({ auth: env.githubToken || undefined, userAgent: "codeladder" });
}

export function verifyWebhookSignature(payload: string, signature: string | null): boolean {
  if (!env.githubWebhookSecret || !signature?.startsWith("sha256=")) return false;
  const expected = Buffer.from(`sha256=${createHmac("sha256", env.githubWebhookSecret).update(payload).digest("hex")}`);
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** How many PRs this user has had merged in repos they don't own (placement signal, F3). */
export async function mergedPrsElsewhere(login: string): Promise<number> {
  try {
    const res = await publicOctokit().rest.search.issuesAndPullRequests({ q: `type:pr author:${login} is:merged -user:${login}`, per_page: 1 });
    return res.data.total_count;
  } catch {
    return 0;
  }
}

/** Bytes of code per language across the user's public repos (first 30 repos). */
export async function languagesFor(login: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  try {
    const repos = await publicOctokit().rest.repos.listForUser({ username: login, per_page: 30, sort: "pushed" });
    for (const r of repos.data) {
      if (r.fork || !r.language) continue;
      out[r.language] = (out[r.language] ?? 0) + (r.size ?? 0) * 1024;
    }
  } catch {
    // Rate-limited or offline: placement falls back to the skill check alone.
  }
  return out;
}

export async function pullRequestDiff(repo: string, prNumber: number): Promise<string> {
  const [owner, name] = repo.split("/");
  const res = await publicOctokit().request("GET /repos/{owner}/{repo}/pulls/{pull_number}", {
    owner,
    repo: name,
    pull_number: prNumber,
    mediaType: { format: "diff" },
  });
  return String(res.data);
}
