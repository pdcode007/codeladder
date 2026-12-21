
const bool = (v: string | undefined, fallback: boolean) =>
  v === undefined || v === "" ? fallback : ["1", "true", "yes", "on"].includes(v.toLowerCase());

/** Server-side configuration. Secrets stay in .env (never in code). */
export const env = {
  /** H1: every API route returns mock data when true. */
  useMocks: bool(process.env.USE_MOCKS, true),
  /** H7: role switcher / "log in as" for demos. */
  demoMode: bool(process.env.DEMO_MODE, true),
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "",
  aiServiceUrl: process.env.AI_SERVICE_URL ?? "http://localhost:8000",
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  githubClientId: process.env.GITHUB_CLIENT_ID ?? "",
  githubAppId: process.env.GITHUB_APP_ID ?? "",
  githubAppPrivateKey: (process.env.GITHUB_APP_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET ?? "",
  githubToken: process.env.GITHUB_TOKEN ?? "",
  sandboxRepo: process.env.SANDBOX_REPO ?? "codeladder-sandbox/playground",
  skillCheckRepo: process.env.SKILL_CHECK_REPO ?? "codeladder-sandbox/skill-check",
  adminGithubUsernames: (process.env.ADMIN_GITHUB_USERNAMES ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  llmConfigured: Boolean(process.env.LLM_API_KEY || process.env.OLLAMA_URL || process.env.LLM_OFFLINE === "true"),
};
