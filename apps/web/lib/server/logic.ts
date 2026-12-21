import type {
  Evidence,
  GapAction,
  GapsResponse,
  LiveIssue,
  NextStep,
  Problem,
  ReplayIssue,
  Rung,
  Skill,
  SkillGap,
  SkillLevel,
  StudentSkill,
  WhatIf,
} from "@codeladder/types";

/** Skills a student must have verified before moving up to each rung. */
export const RUNG_REQUIREMENTS: Record<number, string[]> = {
  1: ["Git basics"],
  2: ["Git basics", "Branching", "Pull requests"],
  3: ["Pull requests", "Code review", "GitHub Issues", "Unit testing", "Debugging"],
  4: ["Code review", "Merge conflicts", "Unit testing", "Docker", "CI/CD", "Documentation"],
};

export const RUNG_NAMES: Record<number, string> = {
  0: "Getting started",
  1: "Git basics",
  2: "Open source",
  3: "Company micro-tasks",
  4: "Industry projects",
};

const clampRung = (n: number): Rung => Math.max(0, Math.min(4, n)) as Rung;

/**
 * F9 gaps = skills needed for the next rung (and the student's target problems) minus verified skills.
 * Each gap links to the best replay issue, live issue, micro-task or lesson for it.
 */
export function computeGaps(input: {
  currentRung: number;
  skills: StudentSkill[];
  catalog: Skill[];
  replayIssues: ReplayIssue[];
  liveIssues: LiveIssue[];
  problems: Problem[];
  targetProblems: Problem[];
}): GapsResponse {
  const current = clampRung(input.currentRung);
  const next = clampRung(current + 1);
  const verified = new Set(input.skills.filter((s) => s.verified).map((s) => s.name.toLowerCase()));
  const levels = new Map(input.skills.map((s) => [s.name.toLowerCase(), s.level as SkillLevel]));
  const byName = new Map(input.catalog.map((s) => [s.name.toLowerCase(), s]));

  const needed = new Map<string, string>();
  for (const name of RUNG_REQUIREMENTS[next] ?? []) needed.set(name.toLowerCase(), `Rung ${next}`);
  for (const p of input.targetProblems) {
    for (const s of p.card.skills) if (!needed.has(s.name.toLowerCase())) needed.set(s.name.toLowerCase(), `${p.companyName}: ${p.title}`);
  }

  const gaps: SkillGap[] = [];
  for (const [key, neededFor] of needed) {
    if (verified.has(key)) continue;
    const skill = byName.get(key);
    if (!skill) continue;
    gaps.push({
      skillId: skill.id,
      name: skill.name,
      group: skill.group,
      neededFor,
      currentLevel: levels.get(key) ?? null,
      action: bestAction(skill.name, input),
    });
  }
  // Rung requirements first, then by how far the student is from the skill.
  const rank = (g: SkillGap) => (g.neededFor.startsWith("Rung") ? 0 : 10) + (g.currentLevel ? 1 : 0);
  gaps.sort((a, b) => rank(a) - rank(b));

  return { currentRung: current, nextRung: next, gaps, whatIf: whatIf(input, verified) };
}

function bestAction(skill: string, input: { replayIssues: ReplayIssue[]; liveIssues: LiveIssue[]; problems: Problem[]; currentRung: number }): GapAction {
  const lower = skill.toLowerCase();
  const replay = input.replayIssues
    .filter((r) => r.skills.some((s) => s.toLowerCase() === lower))
    .sort((a, b) => (a.bestScore ?? -1) - (b.bestScore ?? -1))[0];
  if (replay) return { kind: "replay", id: replay.id, title: `Replay ${replay.repo}#${replay.issueNumber}`, href: `/student/replay/${replay.id}` };
  const issue = input.liveIssues.find((i) => i.skills.some((s) => s.toLowerCase() === lower));
  if (issue) return { kind: "issue", id: issue.id, title: `${issue.repo}#${issue.issueNumber}`, href: `/student/issues/${issue.id}` };
  const task = input.problems.find((p) => p.status === "open" && p.minRung <= Math.max(3, input.currentRung) && p.card.skills.some((s) => s.name.toLowerCase() === lower));
  if (task) return { kind: "task", id: task.id, title: task.title, href: "/student/tasks" };
  return { kind: "lesson", id: "l1", title: "Rung 1 lessons", href: "/student/learn" };
}

function whatIf(input: { liveIssues: LiveIssue[]; problems: Problem[]; replayIssues: ReplayIssue[] }, verified: Set<string>): WhatIf[] {
  const counts = new Map<string, number>();
  const bump = (skills: string[]) => {
    const missing = skills.filter((s) => !verified.has(s.toLowerCase()));
    if (missing.length === 1) counts.set(missing[0], (counts.get(missing[0]) ?? 0) + 1);
  };
  for (const i of input.liveIssues) bump(i.skills);
  for (const p of input.problems.filter((x) => x.status === "open")) bump(p.card.skills.map((s) => s.name));
  for (const r of input.replayIssues) bump(r.skills);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([skill, unlocks]) => ({ skill, unlocks, label: `Learn ${skill} → ${unlocks} more task${unlocks === 1 ? "" : "s"}` }));
}

export function nextStepFor(rung: number, ctx: { lessonsDone: boolean; pendingExplainBackId?: string | null; hasTeam?: string | null }): NextStep {
  if (ctx.pendingExplainBackId) {
    return { title: "Finish your explain-back check", description: "Answer 3 questions about your fix to get the skill verified.", href: `/student/explainback/${ctx.pendingExplainBackId}`, cta: "Start check", rung: clampRung(rung) };
  }
  if (rung <= 1 && !ctx.lessonsDone) {
    return { title: "Finish Rung 1: Learn Git", description: "Short lessons plus a practice PR the bot reviews in under a minute.", href: "/student/learn", cta: "Continue lessons", rung: 1 };
  }
  if (rung <= 2) {
    return { title: "Practise on a real, already-fixed bug", description: "Replay mode: fix it yourself, then compare with the maintainer's fix.", href: "/student/replay", cta: "Open Replay", rung: 2 };
  }
  if (rung === 3) {
    return { title: "Apply to a company micro-task", description: "You're on Rung 3 — small paid-style tasks from verified companies.", href: "/student/tasks", cta: "See tasks", rung: 3 };
  }
  return { title: "Keep your team project moving", description: "Check this week's milestones and your mentor's summary.", href: ctx.hasTeam ? `/student/team/${ctx.hasTeam}` : "/student/tasks", cta: "Open team", rung: 4 };
}

/** Level from evidence (Phase 4.8): count + quality of verified items per skill. */
export function levelFromEvidence(items: Evidence[]): SkillLevel {
  const points = items.reduce((sum, e) => {
    if (e.type === "company_rating") return sum + ((e.score ?? 0) >= 4 ? 3 : 1);
    if (e.type === "explain_back") return sum + 2;
    if (e.type === "pr") return sum + 2;
    if (e.type === "replay") return sum + ((e.score ?? 0) >= 80 ? 2 : 1);
    return sum + 1;
  }, 0);
  return points >= 6 ? "Strong" : points >= 3 ? "Working" : "Beginner";
}

/* -------------------------------------------------------------------------- */
/* Diffs (used for mock replay results and the side-by-side view)             */
/* -------------------------------------------------------------------------- */

export function unifiedDiff(original: Record<string, string>, edited: Record<string, string>): string {
  const out: string[] = [];
  for (const path of Object.keys(edited).sort()) {
    const a = (original[path] ?? "").split("\n");
    const b = edited[path].split("\n");
    if (original[path] === edited[path]) continue;
    out.push(`diff --git a/${path} b/${path}`, `--- a/${path}`, `+++ b/${path}`);
    // LCS-based line diff (files here are small).
    const n = a.length;
    const m = b.length;
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0;
    let j = 0;
    const lines: string[] = [];
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) {
        lines.push(` ${a[i]}`);
        i++;
        j++;
      } else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) {
        lines.push(`+${b[j++]}`);
      } else {
        lines.push(`-${a[i++]}`);
      }
    }
    // Keep 2 lines of context around changes.
    const keep = lines.map((l, idx) => !l.startsWith(" ") || lines.slice(Math.max(0, idx - 2), idx + 3).some((x) => !x.startsWith(" ")));
    let lastKept = -2;
    lines.forEach((l, idx) => {
      if (!keep[idx]) return;
      if (idx !== lastKept + 1) out.push("@@");
      out.push(l);
      lastKept = idx;
    });
  }
  return out.length ? out.join("\n") + "\n" : "";
}

export function changedLines(diff: string): string[] {
  return diff
    .split("\n")
    .filter((l) => (l.startsWith("+") || l.startsWith("-")) && !l.startsWith("+++") && !l.startsWith("---"))
    .map((l) => l[0] + l.slice(1).replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1);
}

export function diffSimilarity(a: string, b: string): number {
  const x = new Set(changedLines(a));
  const y = new Set(changedLines(b));
  if (!x.size || !y.size) return 0;
  const inter = [...x].filter((l) => y.has(l)).length;
  const tokens = (s: Set<string>) => new Set([...s].join(" ").match(/[A-Za-z_]\w+/g) ?? []);
  const tx = tokens(x);
  const ty = tokens(y);
  const tokenOverlap = [...tx].filter((t) => ty.has(t)).length / Math.max(tx.size, ty.size, 1);
  return Math.round((0.5 * (inter / Math.max(x.size, y.size)) + 0.5 * tokenOverlap) * 1000) / 1000;
}

/** Replay score: tests passed 60% + similarity 25% + hints not used 15%. */
export function replayScore(testsPassed: number, testsTotal: number, similarity: number, hintsUsed: number, maxHints: number) {
  const breakdown = {
    tests: Math.round(60 * (testsTotal ? testsPassed / testsTotal : 0) * 10) / 10,
    similarity: Math.round(25 * similarity * 10) / 10,
    hints: Math.round(15 * Math.max(0, 1 - (maxHints ? hintsUsed / maxHints : 0)) * 10) / 10,
  };
  return { breakdown, score: Math.round((breakdown.tests + breakdown.similarity + breakdown.hints) * 10) / 10 };
}

/** Mock-mode explain-back grader (mirrors the AI service's deterministic fallback). */
export function heuristicGrade(question: string, answer: string, keywords: string[], expected: string): { good: boolean; feedback: string } {
  const text = answer.trim();
  if (text.length < 40) return { good: false, feedback: "Too short — explain in your own words, with one concrete example." };
  const q = question.toLowerCase();
  const a = text.toLowerCase();
  const qWords = new Set(q.split(/\W+/).filter((w) => w.length > 3));
  const aWords = a.split(/\W+/).filter((w) => w.length > 3);
  const copied = aWords.length > 0 && aWords.filter((w) => qWords.has(w)).length / aWords.length > 0.8;
  if (copied) return { good: false, feedback: "This mostly repeats the question. Say what the code actually does." };
  if (keywords.some((k) => a.includes(k.toLowerCase()))) return { good: true, feedback: "Clear and specific — you connected it to the actual change." };
  return { good: false, feedback: `Close, but vague. ${expected}` };
}
