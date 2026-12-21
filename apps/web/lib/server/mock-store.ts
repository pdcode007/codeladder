import * as M from "@codeladder/mock";
import type {
  AppNotification,
  Evidence,
  ExplainBack,
  Milestone,
  OnboardingAnswers,
  Problem,
  Rating,
  SandboxReview,
  SkillCheckStep,
  SkillCheckTask,
  StudentSkill,
  Team,
  VisibilitySettings,
} from "@codeladder/types";

type Application = (typeof M.applications)[number];
type SubmissionRow = (typeof M.submissions)[number];

export interface MockState {
  problems: Problem[];
  applications: Application[];
  submissions: SubmissionRow[];
  ratings: Rating[];
  teams: Team[];
  explainBacks: ExplainBack[];
  lessonProgress: Record<string, string[]>;
  notifications: Record<string, AppNotification[]>;
  evidence: Evidence[];
  studentSkills: Record<string, StudentSkill[]>;
  currentRung: Record<string, number>;
  visibility: Record<string, VisibilitySettings>;
  replayBest: Record<string, number>;
  sandboxReviews: Record<string, SandboxReview>;
  onboarding: Record<string, OnboardingAnswers>;
  skillCheck: Record<string, { task: SkillCheckTask; startedAt: number }>;
  nextId: number;
}

const clone = <T,>(v: T): T => structuredClone(v);

function fresh(): MockState {
  return {
    problems: clone(M.problems),
    applications: clone(M.applications),
    submissions: clone(M.submissions),
    ratings: [],
    teams: clone(M.teams),
    explainBacks: clone(M.explainBacks),
    lessonProgress: clone(M.lessonProgress),
    notifications: clone(M.notifications),
    evidence: clone(M.evidence),
    studentSkills: clone(M.studentSkills),
    currentRung: Object.fromEntries(M.students.map((s) => [s.id, s.currentRung])),
    visibility: Object.fromEntries(M.students.map((s) => [s.id, { ...s.visibility }])),
    replayBest: Object.fromEntries(M.replayIssues.filter((r) => r.bestScore !== null).map((r) => [r.id, r.bestScore as number])),
    sandboxReviews: clone(M.sandboxReviews),
    onboarding: {},
    skillCheck: {},
    nextId: 1000,
  };
}

const g = globalThis as unknown as { __codeladderMock?: MockState };

/** In-memory demo state for USE_MOCKS=true. Survives hot reload; resets on server restart. */
export function store(): MockState {
  if (!g.__codeladderMock) g.__codeladderMock = fresh();
  return g.__codeladderMock;
}

export function resetStore(): void {
  g.__codeladderMock = fresh();
}

export function newId(prefix: string): string {
  return `${prefix}${store().nextId++}`;
}

export function allMilestones(): Milestone[] {
  return store().teams.flatMap((t) => t.milestones);
}

export function cloneSteps(task: SkillCheckTask): SkillCheckStep[] {
  return task.steps.map((s) => ({ ...s, done: false, seconds: null }));
}
