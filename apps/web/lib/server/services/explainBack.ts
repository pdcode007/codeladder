import * as M from "@codeladder/mock";
import type { AI, ExplainBack, ExplainBackGrade, ExplainBackQuestion, SessionUser } from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { badRequest, conflict, forbidden, notFound } from "../errors";
import { pullRequestDiff } from "../github";
import { heuristicGrade, levelFromEvidence } from "../logic";
import { toEvidence } from "../mappers";
import { store } from "../mock-store";
import { db } from "../prisma";
import { notify } from "./notifications";

const MAX_ATTEMPTS = 2; // one retry after a hint

type StoredQuestion = AI.ExplainBackQuestion;

/** Strip the grading rubric before anything leaves the server. */
function publicQuestions(qs: StoredQuestion[]): ExplainBackQuestion[] {
  return qs.map(({ id, kind, text }) => ({ id, kind, text }));
}

/**
 * Create an explain-back check (F8). Triggered by a passed replay, or by the GitHub webhook
 * when a student's PR is merged (sourceType "pr", sourceId = Contribution id).
 */
export async function startExplainBack(user: SessionUser, input: { sourceType: "replay" | "pr"; sourceId: string }): Promise<ExplainBack> {
  if (env.useMocks) {
    const eb = store().explainBacks.find((e) => e.sourceId === input.sourceId) ?? store().explainBacks[0];
    return eb;
  }

  let diff = "";
  let title = "";
  let skill = "";
  if (input.sourceType === "replay") {
    const attempt = await db().replayAttempt.findUnique({ where: { id: input.sourceId }, include: { replayIssue: true } });
    if (!attempt || attempt.studentId !== user.id) throw notFound("Replay attempt");
    diff = attempt.diff;
    title = `${attempt.replayIssue.repo}#${attempt.replayIssue.issueNumber} — ${attempt.replayIssue.title}`;
    skill = attempt.replayIssue.skills[0] ?? "";
  } else {
    const c = await db().contribution.findUnique({ where: { id: input.sourceId } });
    if (!c || c.studentId !== user.id) throw notFound("Contribution");
    diff = await pullRequestDiff(c.repo, c.prNumber);
    title = `${c.repo}#${c.prNumber} — ${c.title}`;
    skill = c.skills[0] ?? "";
  }
  if (!diff.trim()) throw badRequest("There's no diff to ask about.");

  const existing = await db().explainBack.findFirst({ where: { studentId: user.id, sourceType: input.sourceType, sourceId: input.sourceId } });
  if (existing) return toExplainBack(existing);

  const { questions } = await aiPost("/explain-back/questions", { diff: diff.slice(0, 30_000), context: title, skill }, { userId: user.id });
  const row = await db().explainBack.create({
    data: { studentId: user.id, sourceType: input.sourceType, sourceId: input.sourceId, sourceTitle: title, skill, diff, questions: questions as unknown as object },
  });
  await notify(user.id, { kind: "explain_back_ready", title: "Explain-back ready", body: `3 questions about ${title}.`, href: `/student/explainback/${row.id}` });
  return toExplainBack(row);
}

type Row = NonNullable<Awaited<ReturnType<ReturnType<typeof db>["explainBack"]["findUnique"]>>>;

function toExplainBack(row: Row): ExplainBack {
  return {
    id: row.id,
    sourceType: row.sourceType as ExplainBack["sourceType"],
    sourceId: row.sourceId,
    sourceTitle: row.sourceTitle,
    skill: row.skill,
    diff: row.diff,
    questions: publicQuestions((row.questions as unknown as StoredQuestion[]) ?? []),
    status: row.status as ExplainBack["status"],
    attempts: row.attempts,
    maxAttempts: MAX_ATTEMPTS,
    grades: (row.grades as unknown as ExplainBackGrade[] | null) ?? [],
    hint: row.hint,
  };
}

export async function getExplainBack(user: SessionUser, id: string): Promise<ExplainBack> {
  if (env.useMocks) {
    const eb = store().explainBacks.find((e) => e.id === id) ?? (id === "eb0" ? { ...store().explainBacks[0], status: "passed" as const } : null);
    if (!eb) throw notFound("Explain-back");
    return eb;
  }
  const row = await db().explainBack.findUnique({ where: { id } });
  if (!row) throw notFound("Explain-back");
  if (row.studentId !== user.id && user.role !== "admin") throw forbidden();
  return toExplainBack(row);
}

function parseAnswers(body: unknown): { questionId: string; answer: string }[] {
  const answers = (body as { answers?: unknown })?.answers;
  if (!Array.isArray(answers) || answers.some((a) => typeof a?.questionId !== "string" || typeof a?.answer !== "string")) {
    throw badRequest("answers must be a list of { questionId, answer }.");
  }
  return answers.map((a) => ({ questionId: a.questionId, answer: String(a.answer).slice(0, 3000) }));
}

/** POST /explain-back/:id/answer — grade; pass = 2 of 3 good; on fail show a hint and allow one retry. */
export async function answerExplainBack(user: SessionUser, id: string, body: unknown): Promise<ExplainBack> {
  const answers = parseAnswers(body);

  if (env.useMocks) {
    const eb = store().explainBacks.find((e) => e.id === id);
    if (!eb) throw notFound("Explain-back");
    if (eb.status === "passed" || eb.status === "failed") throw conflict("This check is already finished.");
    const grades = eb.questions.map((q) => {
      const rubric = M.explainBackRubric[q.id] ?? { keywords: [], hint: "" };
      const a = answers.find((x) => x.questionId === q.id)?.answer ?? "";
      const g = heuristicGrade(q.text, a, rubric.keywords, "Say what the code does for a concrete input.");
      return { questionId: q.id, ...g };
    });
    const passed = grades.filter((g) => g.good).length >= 2;
    eb.attempts += 1;
    eb.grades = grades;
    eb.status = passed ? "passed" : eb.attempts >= eb.maxAttempts ? "failed" : "retry";
    eb.hint = passed ? null : (M.explainBackRubric[grades.find((g) => !g.good)!.questionId]?.hint ?? null);
    if (passed) {
      const skills = store().studentSkills[user.id] ?? [];
      const s = skills.find((x) => x.name === eb.skill);
      if (s) {
        s.verified = true;
        s.evidenceCount += 1;
      }
      store().evidence.push({ id: `e${Date.now()}`, studentId: user.id, skillId: s?.skillId ?? "typescript", type: "explain_back", title: `Explain-back on ${eb.sourceTitle}`, url: `/student/explainback/${eb.id}`, score: Math.round((grades.filter((g) => g.good).length / 3) * 100), isPrivate: false, createdAt: new Date().toISOString() });
    }
    return eb;
  }

  const row = await db().explainBack.findUnique({ where: { id } });
  if (!row) throw notFound("Explain-back");
  if (row.studentId !== user.id) throw forbidden();
  if (row.status === "passed" || row.status === "failed") throw conflict("This check is already finished.");

  const questions = row.questions as unknown as StoredQuestion[];
  const graded = await aiPost("/explain-back/grade", { diff: row.diff.slice(0, 30_000), questions, answers }, { userId: user.id });
  const attempts = row.attempts + 1;
  const status = graded.passed ? "passed" : attempts >= MAX_ATTEMPTS ? "failed" : "retry";
  const updated = await db().explainBack.update({
    where: { id },
    data: { answers, grades: graded.grades as unknown as object, attempts, passed: graded.passed, status, hint: graded.hint ?? null },
  });

  if (graded.passed) await verifySkill(user.id, row.skill, { title: `Explain-back on ${row.sourceTitle}`, url: `/student/explainback/${id}`, score: Math.round((graded.grades.filter((g) => g.good).length / graded.grades.length) * 100) });
  return toExplainBack(updated);
}

/** On pass: mark the related StudentSkill verified, add Evidence, recalculate the level (Phase 4.8). */
export async function verifySkill(studentId: string, skillName: string, ev: { title: string; url: string; score: number }): Promise<void> {
  const skill = skillName ? await db().skill.findFirst({ where: { OR: [{ name: skillName }, { aliases: { has: skillName.toLowerCase() } }] } }) : null;
  if (!skill) return;
  await db().evidence.create({ data: { studentId, skillId: skill.id, type: "explain_back", title: ev.title, url: ev.url, score: ev.score } });
  const all = (await db().evidence.findMany({ where: { studentId, skillId: skill.id } })).map(toEvidence);
  const level = levelFromEvidence(all);
  const profile = await db().studentProfile.findUnique({ where: { userId: studentId } });
  await db().studentSkill.upsert({
    where: { studentId_skillId: { studentId, skillId: skill.id } },
    create: { studentId, skillId: skill.id, verified: true, level, rung: Math.max(1, profile?.currentRung ?? 1) },
    update: { verified: true, level },
  });
}

/** GET /explain-back — the student's checks, newest first (pending ones on top). */
export async function listExplainBacks(user: SessionUser): Promise<ExplainBack[]> {
  if (env.useMocks) return store().explainBacks;
  const rows = await db().explainBack.findMany({ where: { studentId: user.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map(toExplainBack).sort((a, b) => Number(b.status === "pending" || b.status === "retry") - Number(a.status === "pending" || a.status === "retry"));
}
