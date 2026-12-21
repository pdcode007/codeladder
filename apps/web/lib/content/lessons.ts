import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { LessonStep } from "@codeladder/types";

export interface LessonFile {
  id: string;
  order: number;
  title: string;
  summary: string;
  durationMinutes: number;
  steps: LessonStep[];
}

/**
 * Parse a lesson Markdown file:
 *
 *   ---
 *   id: l1
 *   order: 1
 *   title: What are Git and GitHub?
 *   summary: One line.
 *   minutes: 8
 *   ---
 *   ## Step title {#l1s1}
 *   Body in Markdown…
 *   ```command
 *   git --version
 *   ```
 */
export function parseLesson(source: string): LessonFile {
  const m = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error("Lesson is missing its --- front matter ---");
  const meta = Object.fromEntries(m[1].split("\n").filter(Boolean).map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ["id", "order", "title", "summary", "minutes"]) if (!meta[k]) throw new Error(`Lesson front matter needs "${k}"`);
  const steps: LessonStep[] = [];
  for (const chunk of m[2].split(/^## /m).slice(1)) {
    const [head, ...rest] = chunk.split("\n");
    const hm = head.match(/^(.*?)\s*\{#([\w-]+)\}\s*$/);
    if (!hm) throw new Error(`Step heading needs an id, like "## Title {#l1s1}": ${head}`);
    let body = rest.join("\n").trim();
    let command: string | undefined;
    const cm = body.match(/```command\n([\s\S]*?)\n```/);
    if (cm) {
      command = cm[1].trim();
      body = body.replace(cm[0], "").trim();
    }
    steps.push({ id: hm[2], title: hm[1].trim(), body, ...(command ? { command } : {}) });
  }
  return { id: meta.id, order: Number(meta.order), title: meta.title, summary: meta.summary, durationMinutes: Number(meta.minutes), steps };
}

/** All lessons in apps/web/content/lessons, ordered. */
export function loadLessons(dir = path.join(process.cwd(), "content", "lessons")): LessonFile[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => parseLesson(readFileSync(path.join(dir, f), "utf8")))
    .sort((a, b) => a.order - b.order);
}
