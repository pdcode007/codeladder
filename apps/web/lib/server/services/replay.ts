import * as M from "@codeladder/mock";
import type { ReplayAttemptRequest, ReplayIssue, ReplayRunResult, ReplayWorkspace, SessionUser } from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { badRequest, notFound } from "../errors";
import { diffSimilarity, replayScore, unifiedDiff } from "../logic";
import { replayFiles, toReplayIssue } from "../mappers";
import { store } from "../mock-store";
import { db } from "../prisma";
import { startExplainBack } from "./explainBack";
import { notify } from "./notifications";

const PASS_SCORE = 60;

/** GET /replay */
export async function listReplay(user: SessionUser): Promise<ReplayIssue[]> {
  if (env.useMocks) {
    const best = store().replayBest;
    return M.replayIssues.map((r) => ({ ...r, bestScore: best[r.id] ?? null }));
  }
  const [rows, best] = await Promise.all([
    db().replayIssue.findMany({ orderBy: [{ difficulty: "asc" }, { createdAt: "asc" }] }),
    db().replayAttempt.groupBy({ by: ["replayIssueId"], where: { studentId: user.id }, _max: { score: true } }),
  ]);
  const bestBy = new Map(best.map((b) => [b.replayIssueId, b._max.score]));
  return rows.map((r) => toReplayIssue(r, bestBy.get(r.id) ?? null));
}

/** GET /replay/:id — issue text + file tree + files at the parent commit. */
export async function getReplayWorkspace(user: SessionUser, id: string): Promise<ReplayWorkspace> {
  if (env.useMocks) {
    const issue = M.replayIssues.find((r) => r.id === id);
    if (!issue) throw notFound("Replay issue");
    return { issue: { ...issue, bestScore: store().replayBest[id] ?? null }, tree: M.repoTree, files: M.repoFiles };
  }
  const row = await db().replayIssue.findUnique({ where: { id } });
  if (!row) throw notFound("Replay issue");
  const best = await db().replayAttempt.aggregate({ where: { studentId: user.id, replayIssueId: id }, _max: { score: true } });
  const files = replayFiles(row);
  return { issue: toReplayIssue(row, best._max.score ?? null), tree: M.buildTree(files), files };
}

function parseAttempt(body: unknown): ReplayAttemptRequest {
  const b = body as ReplayAttemptRequest;
  if (!b || !Array.isArray(b.files) || b.files.some((f) => typeof f?.path !== "string" || typeof f?.content !== "string")) {
    throw badRequest("files must be a list of { path, content }.");
  }
  if (b.files.length > 50 || b.files.some((f) => f.content.length > 200_000)) throw badRequest("Too many or too large files.");
  return { files: b.files, hintsUsed: Math.max(0, Math.min(10, Number(b.hintsUsed) || 0)) };
}

/** POST /replay/:id/attempt — run tests, diff vs the real fix, score, save evidence (F5). */
export async function attemptReplay(user: SessionUser, id: string, body: unknown): Promise<ReplayRunResult> {
  const req = parseAttempt(body);

  if (env.useMocks) {
    const issue = M.replayIssues.find((r) => r.id === id);
    if (!issue) throw notFound("Replay issue");
    const original = Object.fromEntries(M.repoFiles.map((f) => [f.path, f.content]));
    const edited = Object.fromEntries(req.files.map((f) => [f.path, f.content]));
    const yourDiff = unifiedDiff(original, edited);
    if (!yourDiff) {
      return { attemptId: "", testsPassed: 0, testsTotal: 0, testOutput: "No changes to test — edit a file first.", yourDiff: "", realDiff: M.realFixDiff, similarity: 0, hintsUsed: req.hintsUsed, score: 0, breakdown: { tests: 0, similarity: 0, hints: 0 }, explanation: "You didn't change any files yet. Make an edit and run the tests again.", explainBackId: null };
    }
    // Mock test runner for the demo repo: the rounding test passes once Math.floor is gone from discountAmount.
    const discount = edited["src/discount.ts"] ?? original["src/discount.ts"];
    const roundingFixed = /Math\.round\(/.test(discount) && !/Math\.floor\(\(subtotal/.test(discount);
    const clamped = /Math\.min\([^)]*100\)|>\s*100|Math\.min\(Math\.max/.test(discount);
    const testsTotal = 6;
    const testsPassed = 4 + (roundingFixed ? 1 : 0) + (clamped ? 1 : 0);
    const similarity = diffSimilarity(yourDiff, M.realFixDiff);
    const { score, breakdown } = replayScore(testsPassed, testsTotal, similarity, req.hintsUsed, issue.hints.length);
    const st = store();
    st.replayBest[id] = Math.max(st.replayBest[id] ?? 0, score);
    const passed = testsPassed === testsTotal && score >= PASS_SCORE;
    let explainBackId: string | null = null;
    if (passed) {
      const eb = st.explainBacks.find((e) => e.sourceId === id) ?? st.explainBacks[0];
      eb.status = eb.status === "passed" ? "passed" : "pending";
      eb.diff = yourDiff;
      explainBackId = eb.id;
      await notify(user.id, { kind: "explain_back_ready", title: "Explain-back ready", body: `3 questions about your ${issue.repo}#${issue.issueNumber} fix.`, href: `/student/explainback/${eb.id}` });
    }
    const lines = [
      ` ${roundingFixed ? "✓" : "×"} rounds percent discounts to the nearest paisa`,
      ` ${clamped ? "✓" : "×"} caps percent discounts at 100%`,
      " ✓ takes a flat amount off",
      " ✓ never takes more than the subtotal for flat discounts",
      " ✓ takes a percentage off",
      " ✓ returns the subtotal when there is no discount",
      "",
      ` Tests  ${testsPassed} passed${testsPassed < testsTotal ? ` | ${testsTotal - testsPassed} failed` : ""} (${testsTotal})`,
    ];
    return {
      attemptId: `ra${Date.now()}`,
      testsPassed,
      testsTotal,
      testOutput: lines.join("\n"),
      yourDiff,
      realDiff: M.realFixDiff,
      similarity,
      hintsUsed: req.hintsUsed,
      score,
      breakdown,
      explanation: passed
        ? "Your fix makes every test pass. The maintainer also clamped negative percents with Math.max(…, 0) and added two regression tests — worth copying that habit."
        : "Some tests still fail. Look at how discountAmount turns a percent into paise, and whether a percent above 100 is handled.",
      explainBackId,
    };
  }

  const issue = await db().replayIssue.findUnique({ where: { id } });
  if (!issue) throw notFound("Replay issue");
  const originalFiles = replayFiles(issue).map(({ path, content }) => ({ path, content }));
  const run = await aiPost(
    "/replay/run",
    {
      replayIssueId: issue.id,
      repo: issue.repo,
      parentCommit: issue.parentCommit,
      image: issue.image || `codeladder/replay-${issue.repo.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
      testCommand: issue.testCommand,
      originalFiles,
      files: req.files,
      realDiff: issue.realDiff,
      hintsUsed: req.hintsUsed,
      maxHints: issue.hints.length || 3,
      timeoutSeconds: 60,
    },
    { userId: user.id, timeoutMs: 150_000 },
  );

  const base: ReplayRunResult = {
    attemptId: "",
    testsPassed: run.testsPassed,
    testsTotal: run.testsTotal,
    testOutput: run.testOutput,
    yourDiff: run.yourDiff,
    realDiff: issue.realDiff,
    similarity: run.similarity,
    hintsUsed: req.hintsUsed,
    score: run.score,
    breakdown: { tests: run.breakdown.tests ?? 0, similarity: run.breakdown.similarity ?? 0, hints: run.breakdown.hints ?? 0 },
    explanation: run.explanation,
    explainBackId: null,
  };
  if (!run.ran) return base; // empty attempt or sandbox down: nothing to save

  const attempt = await db().replayAttempt.create({
    data: { studentId: user.id, replayIssueId: issue.id, diff: run.yourDiff, testsPassed: run.testsPassed, testsTotal: run.testsTotal, similarityScore: run.similarity, hintsUsed: req.hintsUsed, score: run.score },
  });
  const skill = issue.skills.length ? await db().skill.findFirst({ where: { name: { in: issue.skills } } }) : null;
  if (skill) {
    await db().evidence.create({
      data: { studentId: user.id, skillId: skill.id, type: "replay", title: `Replay: ${issue.repo}#${issue.issueNumber} ${issue.title}`, url: `/student/replay/${issue.id}`, score: run.score },
    });
  }

  let explainBackId: string | null = null;
  if (run.testsTotal > 0 && run.testsPassed === run.testsTotal && run.score >= PASS_SCORE) {
    const eb = await startExplainBack(user, { sourceType: "replay", sourceId: attempt.id });
    explainBackId = eb.id;
  }
  return { ...base, attemptId: attempt.id, explainBackId };
}
