import path from "node:path";
import { defineConfig } from "prisma/config";

// Load the repo-root .env so every package shares one config file.
try {
  process.loadEnvFile(path.join(import.meta.dirname, "../../.env"));
} catch {
  // No .env yet (CI or first clone) — fall back to the process environment.
}

export default defineConfig({
  schema: path.join("prisma", "schema.prisma"),
  migrations: {
    path: path.join("prisma", "migrations"),
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // `prisma generate` (run on every install/build, e.g. on Vercel) needs no database, so a
    // missing DATABASE_URL must not fail it. migrate/seed fail clearly against the placeholder.
    url: process.env.DATABASE_URL || "postgresql://placeholder:5432/codeladder",
  },
});
