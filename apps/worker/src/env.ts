import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Shared root .env (never overwrites variables already set).
const rootEnv = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  aiServiceUrl: process.env.AI_SERVICE_URL ?? "http://localhost:8000",
  githubToken: process.env.GITHUB_TOKEN ?? "",
  curatedRepos: list(process.env.CURATED_REPOS),
  demoRepos: list(process.env.DEMO_REPOS),
};
