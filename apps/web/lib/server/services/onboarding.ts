import * as M from "@codeladder/mock";
import type { AI, OnboardingAnswers, Rung, SessionUser, SkillCheckResult, SkillCheckStep, SkillCheckTask } from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { badRequest, notFound } from "../errors";
import { languagesFor, mergedPrsElsewhere } from "../github";
import { cloneSteps, store } from "../mock-store";
import { db } from "../prisma";

/** F2: which skill check to show, from the onboarding answers. */
export function variantFor(a: OnboardingAnswers): SkillCheckTask["variant"] {
  if (a.newToGit) return "beginner";
  if (a.contributedOpenSource && a.industryProjects) return "advanced";
  return "standard";
}

function isAnswers(v: unknown): v is OnboardingAnswers {
  const a = v as OnboardingAnswers;
  return !!a && typeof a.newToGit === "boolean" && typeof a.contributedOpenSource === "boolean" && typeof a.industryProjects === "boolean";
}

function taskFor(variant: SkillCheckTask["variant"]): SkillCheckTask {
  const t = M.skillCheckTasks[variant];
  return { ...t, repoUrl: `https://github.com/${env.skillCheckRepo}`, steps: cloneSteps(t) };
}

/** POST /onboarding */
export async function saveOnboarding(user: SessionUser, body: unknown): Promise<{ variant: SkillCheckTask["variant"] }> {
  if (!isAnswers(body)) throw badRequest("Answer all three questions.");
  const variant = variantFor(body);
  if (env.useMocks) {
    const st = store();
    st.onboarding[user.id] = body;
    st.skillCheck[user.id] = { task: taskFor(variant), startedAt: Date.now() };
    return { variant };
  }
  await db().studentProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, onboardingAnswers: { ...body } },
    update: { onboardingAnswers: { ...body } },
  });
  await db().skillCheck.create({ data: { studentId: user.id, variant, steps: cloneSteps(M.skillCheckTasks[variant]).map(({ id }) => ({ id, done: false, seconds: null })) } });
  return { variant };
}

/** GET /skill-check — the task plus live step status (the GitHub webhook ticks steps off). */
export async function getSkillCheck(user: SessionUser): Promise<SkillCheckTask & { startedAt: string; completed: boolean }> {
  if (env.useMocks) {
    const st = store();
    st.skillCheck[user.id] ??= { task: taskFor(variantFor(st.onboarding[user.id] ?? { newToGit: true, contributedOpenSource: false, industryProjects: false })), startedAt: Date.now() };
    const { task, startedAt } = st.skillCheck[user.id];
    return { ...task, startedAt: new Date(startedAt).toISOString(), completed: task.steps.every((s) => s.done) };
  }
  const check = await db().skillCheck.findFirst({ where: { studentId: user.id }, orderBy: { startedAt: "desc" } });
  if (!check) throw notFound("Skill check (answer the onboarding questions first)");
  const base = taskFor(check.variant as SkillCheckTask["variant"]);
  const state = new Map(((check.steps as unknown as SkillCheckStep[]) ?? []).map((s) => [s.id, s]));
  const steps = base.steps.map((s) => ({ ...s, done: state.get(s.id)?.done ?? false, seconds: state.get(s.id)?.seconds ?? null }));
  return { ...base, steps, startedAt: check.startedAt.toISOString(), completed: !!check.completedAt || steps.every((s) => s.done) };
}

/** Demo only (mock mode): tick a step as if the webhook had seen it. */
export async function markStepDemo(user: SessionUser, stepId: string): Promise<SkillCheckTask> {
  const st = store();
  const entry = st.skillCheck[user.id];
  if (!entry) throw notFound("Skill check");
  const step = entry.task.steps.find((s) => s.id === stepId);
  if (!step) throw badRequest("Unknown step.");
  const doneBefore = entry.task.steps.filter((s) => s.done).reduce((n, s) => n + (s.seconds ?? 0), 0);
  step.done = !step.done;
  step.seconds = step.done ? Math.max(20, Math.round((Date.now() - entry.startedAt) / 1000) - doneBefore) : null;
  return entry.task;
}

const GROUP_SKILLS: Record<string, string[]> = {
  "Git & GitHub": ["git-basics", "branching", "pull-requests"],
  Languages: [],
  Web: [],
  "Backend & Data": [],
  "DevOps & Tools": [],
  "Engineering practice": ["debugging"],
};

/** POST /skill-check/submit — F3 placement: a rung per skill group, saved to the student. */
export async function submitSkillCheck(user: SessionUser): Promise<SkillCheckResult> {
  const check = await getSkillCheck(user);
  const answers: OnboardingAnswers = env.useMocks
    ? (store().onboarding[user.id] ?? { newToGit: true, contributedOpenSource: false, industryProjects: false })
    : (((await db().studentProfile.findUnique({ where: { userId: user.id } }))?.onboardingAnswers as unknown as OnboardingAnswers | null) ?? { newToGit: true, contributedOpenSource: false, industryProjects: false });

  const github: AI.PlacementRequest["github"] = env.useMocks
    ? { mergedPrsElsewhere: 0, publicRepos: 0, languages: {} }
    : { mergedPrsElsewhere: await mergedPrsElsewhere(user.username), publicRepos: 0, languages: await languagesFor(user.username) };

  const placement = env.useMocks
    ? mockPlacement(check, answers)
    : await aiPost("/placement", { answers, steps: check.steps.map((s) => ({ id: s.id, done: s.done, seconds: s.seconds ?? null })), timeLimitSeconds: check.timeLimitMinutes * 60, github }, { userId: user.id });

  const result: SkillCheckResult = {
    overallRung: placement.overallRung as Rung,
    totalSeconds: placement.totalSeconds,
    placements: placement.placements.map((p) => ({ group: p.group, rung: p.rung as Rung, reason: p.reason })),
  };

  if (env.useMocks) {
    store().currentRung[user.id] = Math.max(store().currentRung[user.id] ?? 0, result.overallRung);
    return result;
  }

  await db().$transaction(async (tx) => {
    await tx.studentProfile.update({ where: { userId: user.id }, data: { currentRung: result.overallRung } });
    const latest = await tx.skillCheck.findFirst({ where: { studentId: user.id }, orderBy: { startedAt: "desc" } });
    if (latest) await tx.skillCheck.update({ where: { id: latest.id }, data: { completedAt: new Date(), result: result as unknown as object } });
    for (const p of result.placements) {
      for (const skillId of GROUP_SKILLS[p.group] ?? []) {
        await tx.studentSkill.upsert({
          where: { studentId_skillId: { studentId: user.id, skillId } },
          create: { studentId: user.id, skillId, rung: p.rung, level: p.rung >= 2 ? "Working" : "Beginner" },
          update: { rung: p.rung },
        });
      }
    }
  });
  return result;
}

/** Same rules as the AI service's placement, for mock mode. */
function mockPlacement(check: SkillCheckTask, answers: OnboardingAnswers): AI.PlacementResponse {
  const allDone = check.steps.every((s) => s.done);
  const total = check.steps.reduce((n, s) => n + (s.seconds ?? 0), 0);
  const gitRung = answers.contributedOpenSource && allDone ? 2 : 1;
  const why = allDone
    ? `You finished every step in ${Math.round(total / 60)} min${answers.contributedOpenSource ? " and you've contributed to open source before" : ""}.`
    : `Start with Rung 1 lessons — still to do: ${check.steps.filter((s) => !s.done).map((s) => s.id).join(", ")}.`;
  return {
    overallRung: gitRung,
    totalSeconds: total,
    placements: [
      { group: "Git & GitHub", rung: gitRung, reason: why },
      { group: "Languages", rung: 1, reason: "We'll confirm language skills through Replay mode." },
      { group: "Web", rung: 1, reason: "No web evidence yet." },
      { group: "Backend & Data", rung: 1, reason: "No backend evidence yet." },
      { group: "DevOps & Tools", rung: 1, reason: "No DevOps evidence yet." },
      { group: "Engineering practice", rung: allDone ? 2 : 1, reason: allDone ? "Clean PR flow shows good habits." : "Replay mode will build testing habits." },
    ],
  };
}
