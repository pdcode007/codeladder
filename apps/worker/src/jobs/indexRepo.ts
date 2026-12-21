import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { ai, log } from "../clients.ts";

const run = promisify(execFile);
const SKIP_DIRS = new Set([".git", "node_modules", "vendor", "dist", "build", ".next", "__pycache__", ".venv", "venv", "target", "coverage"]);
const MAX_FILE = 200_000;
const MAX_TOTAL = 12_000_000;

async function walk(root: string, dir = ""): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir.split(path.sep).join("/"), e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) out.push(...(await walk(root, rel)));
    } else if (e.isFile()) out.push(rel);
  }
  return out;
}

/** F7 indexing: shallow clone, send text files to the AI service (it chunks, summarises and embeds). */
export async function indexRepo(data: { repo?: string }): Promise<string> {
  const repo = data.repo;
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("index-repo needs { repo: 'owner/name' }");
  const dir = await mkdtemp(path.join(os.tmpdir(), "codeladder-index-"));
  try {
    await run("git", ["clone", "--depth", "1", "--quiet", `https://github.com/${repo}.git`, dir], { timeout: 180_000 });
    const { stdout } = await run("git", ["-C", dir, "rev-parse", "HEAD"]);
    const commit = stdout.trim();
    const files: { path: string; content: string }[] = [];
    let total = 0;
    for (const rel of await walk(dir)) {
      const abs = path.join(dir, rel);
      const s = await stat(abs);
      if (s.size > MAX_FILE || total + s.size > MAX_TOTAL) continue;
      const buf = await readFile(abs);
      if (buf.includes(0)) continue; // binary
      files.push({ path: rel, content: buf.toString("utf8") });
      total += s.size;
    }
    log("index-repo", `${repo}@${commit.slice(0, 7)}: sending ${files.length} files (${Math.round(total / 1024)} KB)`);
    const res = await ai("/index/repo", { repo, commit, files }, 30 * 60_000);
    return `Indexed ${repo}: ${JSON.stringify(res)}`;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
