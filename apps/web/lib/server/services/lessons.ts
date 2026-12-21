import * as M from "@codeladder/mock";
import type { Lesson, LessonStep, LessonsResponse, SandboxReview, SessionUser } from "@codeladder/types";
import { env } from "../env";
import { badRequest, notFound } from "../errors";
import { store } from "../mock-store";
import { db } from "../prisma";

/** GET /lessons — Rung 1 lessons with progress, plus the latest sandbox bot review (F4). */
export async function getLessons(user: SessionUser): Promise<LessonsResponse> {
  const sandboxUrl = `https://github.com/${env.sandboxRepo}`;
  if (env.useMocks) {
    const done = new Set(store().lessonProgress[user.id] ?? []);
    const lessons: Lesson[] = M.lessons.map((l) => ({ ...l, completedStepIds: l.steps.filter((s) => done.has(s.id)).map((s) => s.id) }));
    return { lessons, sandbox: { repoUrl: sandboxUrl, latestReview: store().sandboxReviews[user.id] ?? null } };
  }
  const [rows, progress, review] = await Promise.all([
    db().lesson.findMany({ orderBy: { order: "asc" } }),
    db().lessonProgress.findMany({ where: { studentId: user.id } }),
    db().sandboxReview.findFirst({ where: { studentId: user.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const byLesson = new Map(progress.map((p) => [p.lessonId, p.completedStepIds]));
  const latestReview: SandboxReview | null = review
    ? { prNumber: review.prNumber, prTitle: review.prTitle, branch: review.branch, url: review.url, checks: review.checks as unknown as SandboxReview["checks"], comment: review.comment, createdAt: review.createdAt.toISOString() }
    : null;
  return {
    lessons: rows.map((l) => ({
      id: l.id,
      order: l.order,
      title: l.title,
      summary: l.summary,
      durationMinutes: l.durationMinutes,
      steps: l.steps as unknown as LessonStep[],
      completedStepIds: byLesson.get(l.id) ?? [],
    })),
    sandbox: { repoUrl: sandboxUrl, latestReview },
  };
}

/** POST /lessons/:id/progress { stepId, done } — progress is saved per step. */
export async function saveLessonProgress(user: SessionUser, lessonId: string, body: unknown): Promise<{ completedStepIds: string[] }> {
  const { stepId, done } = (body ?? {}) as { stepId?: string; done?: boolean };
  if (!stepId || typeof done !== "boolean") throw badRequest("stepId and done are required.");

  if (env.useMocks) {
    const lesson = M.lessons.find((l) => l.id === lessonId);
    if (!lesson || !lesson.steps.some((s) => s.id === stepId)) throw notFound("Lesson step");
    const st = store();
    const set = new Set(st.lessonProgress[user.id] ?? []);
    if (done) set.add(stepId);
    else set.delete(stepId);
    st.lessonProgress[user.id] = [...set];
    return { completedStepIds: lesson.steps.filter((s) => set.has(s.id)).map((s) => s.id) };
  }

  const lesson = await db().lesson.findUnique({ where: { id: lessonId } });
  const steps = (lesson?.steps as unknown as LessonStep[] | undefined) ?? [];
  if (!lesson || !steps.some((s) => s.id === stepId)) throw notFound("Lesson step");
  const existing = await db().lessonProgress.findUnique({ where: { studentId_lessonId: { studentId: user.id, lessonId } } });
  const set = new Set(existing?.completedStepIds ?? []);
  if (done) set.add(stepId);
  else set.delete(stepId);
  const ids = steps.filter((s) => set.has(s.id)).map((s) => s.id);
  await db().lessonProgress.upsert({
    where: { studentId_lessonId: { studentId: user.id, lessonId } },
    create: { studentId: user.id, lessonId, completedStepIds: ids },
    update: { completedStepIds: ids },
  });
  if (ids.length === steps.length) {
    // Finishing every Rung 1 lesson moves a Rung 0 student onto Rung 1.
    await db().studentProfile.updateMany({ where: { userId: user.id, currentRung: { lt: 1 } }, data: { currentRung: 1 } });
  }
  return { completedStepIds: ids };
}
