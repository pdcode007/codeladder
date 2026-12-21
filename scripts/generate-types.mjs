#!/usr/bin/env node
// H5: AI service OpenAPI spec -> packages/types/src/ai.gen.ts
// Usage: npm run generate-types   (uses services/ai/.venv if present, else `python`)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ai = path.join(root, "services", "ai");
const venvPython = [path.join(ai, ".venv", "Scripts", "python.exe"), path.join(ai, ".venv", "bin", "python")].find(existsSync);
const python = venvPython ?? "python";
const spec = path.join(ai, "openapi.json");
const out = path.join(root, "packages", "types", "src", "ai.gen.ts");

console.log(`1/2 Dumping OpenAPI spec with ${python}`);
execFileSync(python, [path.join(ai, "scripts", "dump_openapi.py"), spec], { stdio: "inherit", cwd: ai, env: { ...process.env, USE_MOCKS: "true" } });

console.log("2/2 Generating TypeScript types");
const cli = path.join(root, "node_modules", "openapi-typescript", "bin", "cli.js");
execFileSync(process.execPath, [cli, spec, "-o", out], { stdio: "inherit" });
console.log(`Wrote ${path.relative(root, out)}`);
