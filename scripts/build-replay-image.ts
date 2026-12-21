/**
 * Builds the Docker image the replay sandbox runs tests in, for the seeded demo repo
 * (tinyshop/cart-utils at the parent commit of the fix). Dependencies are installed at
 * build time, so tests can run later with --network none.
 *
 *   npx tsx scripts/build-replay-image.ts
 *
 * Writes the repo snapshot to a temp folder, then runs `docker build`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { repoFiles } from "../mock/repoFiles";

const TAG = "codeladder/replay-cart-utils:latest";

const dir = mkdtempSync(path.join(tmpdir(), "codeladder-replay-"));
for (const f of repoFiles) {
  const target = path.join(dir, f.path);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, f.content);
}
writeFileSync(
  path.join(dir, "Dockerfile"),
  ["FROM node:22-alpine", "WORKDIR /workspace", "COPY . .", "RUN npm install --no-audit --no-fund", 'CMD ["npx", "vitest", "run"]', ""].join("\n"),
);

console.info(`Building ${TAG} from ${dir}`);
execFileSync("docker", ["build", "-t", TAG, dir], { stdio: "inherit" });
console.info(`Done. Replay issue rp1 uses image ${TAG}.`);
