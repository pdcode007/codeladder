import * as M from "@codeladder/mock";
import type {
  Activity,
  Evidence,
  GapsResponse,
  LiveIssue,
  MeResponse,
  Problem,
  Profile,
  ReplayIssue,
  SessionUser,
  Skill,
  SkillGroup,
  Student,
  StudentSkill,
  VisibilitySettings,
} from "@codeladder/types";
import { env } from "../env";
import { notFound } from "../errors";
import { computeGaps, nextStepFor } from "../logic";
import { problemInclude, toEvidence, toProblem, toReplayIssue, toStudent, toStudentSkill } from "../mappers";
import { store } from "../mock-store";
import { db } from "../prisma";

/* ------------------------------------------------------------------ mock helpers */

export function mockStudent(id: string): Student | null {
  const s = M.students.find((x) => x.id === id);
  if (!s) return null;
  const st = store();
  return { ...s, currentRung: (st.currentRung[id] ?? s.currentRung) as Student["currentRung"], visibility: st.visibility[id] ?? s.visibility, onboardingAnswers: st.onboarding[id] ?? s.onboardingAnswers };
}

export function mockSkills(id: string): StudentSkill[] {
  return store().studentSkills[id] ?? [];
}

function stats(evidence: Evidence[], skills: StudentSkill[]): MeResponse["stats"] {
  return {
    verifiedSkills: skills.filter((s) => s.verified).length,
    mergedPrs: evidence.filter((e) => e.type === "pr" && e.title.startsWith("Merged")).length,
    replaysPassed: evidence.filter((e) => e.type === "replay" && (e.score ?? 0) >= 60).length,
    companyRatings: evidence.filter((e) => e.type === "company_rating").length,
  };
}

/* ------------------------------------------------------------------ real helpers */

export async function loadStudent(userId: string): Promise<Student> {
  const u = await db().user.findUnique({ where: { id: userId }, include: { studentProfile: true, college: true } });
  if (!u) throw notFound("Student");
  return toStudent(u);
}

export async function loadSkills(userId: string): Promise<StudentSkill[]> {
  const [rows, counts] = await Promise.all([
    db().studentSkill.findMany({ where: { studentId: userId }, include: { skill: true }, orderBy: { skill: { name: "asc" } } }),
    db().evidence.groupBy({ by: ["skillId"], where: { studentId: userId }, _count: { _all: true } }),
  ]);
  const countBy = new Map(counts.map((c) => [c.skillId, c._count._all]));
  return rows.map((r) => toStudentSkill(r, countBy.get(r.skillId) ?? 0));
}

async function loadCatalog(): Promise<Skill[]> {
  const rows = await db().skill.findMany();
  return rows.map((r) => ({ id: r.id, name: r.name, group: r.group as SkillGroup, aliases: r.aliases }));
}

/* ------------------------------------------------------------------ GET /me */

export async function getMe(user: SessionUser): Promise<MeResponse> {
  if (user.role !== "student" && user.role !== "admin") {
    return { user, student: null, nextStep: null, recentActivity: [], stats: { verifiedSkills: 0, mergedPrs: 0, replaysPassed: 0, companyRatings: 0 } };
  }
  if (env.useMocks) {
    const student = mockStudent(user.id) ?? mockStudent("s1")!;
    const st = store();
    const evidence = st.evidence.filter((e) => e.studentId === student.id);
    const pending = st.explainBacks.find((e) => e.status === "pending" || e.status === "retry");
    const lessonsDone = (st.lessonProgress[student.id]?.length ?? 0) >= M.lessons.reduce((n, l) => n + l.steps.length, 0);
    const team = st.teams.find((t) => t.members.some((m) => m.studentId === student.id));
    return {
      user,
      student,
      nextStep: nextStepFor(student.currentRung, { lessonsDone, pendingExplainBackId: pending?.id, hasTeam: team?.id }),
      recentActivity: M.activity,
      stats: stats(evidence, mockSkills(student.id)),
    };
  }

  const [student, skills, evidenceRows, pending, team, progress, lessonCount] = await Promise.all([
    loadStudent(user.id),
    loadSkills(user.id),
    db().evidence.findMany({ where: { studentId: user.id }, orderBy: { createdAt: "desc" } }),
    db().explainBack.findFirst({ where: { studentId: user.id, status: { in: ["pending", "retry"] } }, orderBy: { createdAt: "desc" } }),
    db().teamMember.findFirst({ where: { studentId: user.id }, select: { teamId: true } }),
    db().lessonProgress.findMany({ where: { studentId: user.id } }),
    db().lesson.findMany({ select: { steps: true } }),
  ]);
  const totalSteps = lessonCount.reduce((n, l) => n + (Array.isArray(l.steps) ? l.steps.length : 0), 0);
  const doneSteps = progress.reduce((n, p) => n + p.completedStepIds.length, 0);
  const evidence = evidenceRows.map(toEvidence);
  return {
    user,
    student,
    nextStep: nextStepFor(student.currentRung, { lessonsDone: totalSteps > 0 && doneSteps >= totalSteps, pendingExplainBackId: pending?.id, hasTeam: team?.teamId }),
    recentActivity: await recentActivity(user.id),
    stats: stats(evidence, skills),
  };
}

async function recentActivity(userId: string): Promise<Activity[]> {
  const [evidence, apps, attempts] = await Promise.all([
    db().evidence.findMany({ where: { studentId: userId }, include: { skill: true }, orderBy: { createdAt: "desc" }, take: 6 }),
    db().application.findMany({ where: { studentId: userId }, include: { problem: { include: { company: true } } }, orderBy: { createdAt: "desc" }, take: 3 }),
    db().replayAttempt.findMany({ where: { studentId: userId }, include: { replayIssue: true }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);
  const items: Activity[] = [
    ...evidence.map((e): Activity => ({
      id: `e-${e.id}`,
      kind: e.type === "company_rating" ? "rating" : e.type === "explain_back" ? "explain_back" : e.type === "replay" ? "replay" : "pr",
      title: e.title,
      detail: `${e.skill.name}${e.score !== null ? ` · ${e.score}` : ""}`,
      href: e.url ?? undefined,
      createdAt: e.createdAt.toISOString(),
    })),
    ...apps.map((a): Activity => ({ id: `a-${a.id}`, kind: "application", title: "Applied to a task", detail: `${a.problem.company.name} · ${a.problem.title}`, href: "/student/tasks", createdAt: a.createdAt.toISOString() })),
    ...attempts.map((r): Activity => ({ id: `r-${r.id}`, kind: "replay", title: `Replay scored ${Math.round(r.score)}`, detail: `${r.replayIssue.repo}#${r.replayIssue.issueNumber}`, href: `/student/replay/${r.replayIssueId}`, createdAt: r.createdAt.toISOString() })),
  ];
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
}

/* ------------------------------------------------------------------ GET /me/skills, /me/gaps */

export async function getMySkills(user: SessionUser): Promise<StudentSkill[]> {
  return env.useMocks ? mockSkills(user.id === "admin" ? "s1" : user.id) : loadSkills(user.id);
}

export async function getGaps(user: SessionUser): Promise<GapsResponse> {
  if (env.useMocks) {
    const id = user.id === "admin" ? "s1" : user.id;
    const st = store();
    const applied = new Set(st.applications.filter((a) => a.studentId === id).map((a) => a.problemId));
    return computeGaps({
      currentRung: st.currentRung[id] ?? 1,
      skills: mockSkills(id),
      catalog: M.skills,
      replayIssues: M.replayIssues.map((r) => ({ ...r, bestScore: st.replayBest[r.id] ?? null })),
      liveIssues: M.liveIssues,
      problems: st.problems,
      targetProblems: st.problems.filter((p) => applied.has(p.id)),
    });
  }
  const [student, skills, catalog, replays, issues, problems, applied] = await Promise.all([
    loadStudent(user.id),
    loadSkills(user.id),
    loadCatalog(),
    db().replayIssue.findMany(),
    db().liveIssue.findMany({ take: 200, orderBy: { lastSynced: "desc" } }),
    db().problem.findMany({ where: { status: "open" }, include: problemInclude }),
    db().application.findMany({ where: { studentId: user.id }, include: { problem: { include: problemInclude } } }),
  ]);
  const replayIssues: ReplayIssue[] = replays.map((r) => toReplayIssue(r, null));
  const liveIssues = issues.map((i) => ({ id: i.id, repo: i.repo, issueNumber: i.issueNumber, skills: i.skills }) as unknown as LiveIssue);
  return computeGaps({
    currentRung: student.currentRung,
    skills,
    catalog,
    replayIssues,
    liveIssues,
    problems: problems.map(toProblem),
    targetProblems: applied.map((a) => toProblem(a.problem)) as Problem[],
  });
}

/* ------------------------------------------------------------------ profile (F10) */

export async function getProfile(username: string, viewer: SessionUser | null): Promise<Profile> {
  let student: Student;
  let skills: StudentSkill[];
  let evidence: Evidence[];

  if (env.useMocks) {
    const s = M.students.find((x) => x.username === username);
    if (!s) throw notFound("Profile");
    student = mockStudent(s.id)!;
    skills = mockSkills(s.id);
    evidence = store().evidence.filter((e) => e.studentId === s.id);
  } else {
    const u = await db().user.findUnique({ where: { githubUsername: username }, include: { studentProfile: true, college: true } });
    if (!u || !u.studentProfile) throw notFound("Profile");
    student = toStudent(u);
    skills = await loadSkills(u.id);
    evidence = (await db().evidence.findMany({ where: { studentId: u.id }, orderBy: { createdAt: "desc" } })).map(toEvidence);
  }

  const isOwner = viewer?.id === student.id || viewer?.role === "admin";
  const vis = student.visibility;
  if (!vis.profilePublic && !isOwner) throw notFound("Profile");

  const visibleEvidence = evidence
    .filter((e) => isOwner || vis.showCompanyWork || e.type !== "company_rating")
    .map((e) => {
      const out = { ...e };
      if (!isOwner && !vis.showScores) out.score = null;
      if (e.isPrivate && !isOwner) {
        // "Verified by [Company], details private"
        out.title = `Verified by ${e.verifiedBy ?? "a company"}, details private`;
        out.url = null;
      }
      return out;
    });

  return {
    student,
    skills: skills
      .map((s) => ({ ...s, evidence: visibleEvidence.filter((e) => e.skillId === s.skillId) }))
      .sort((a, b) => Number(b.verified) - Number(a.verified) || b.rung - a.rung),
    stats: stats(evidence, skills),
  };
}

export async function updateVisibility(user: SessionUser, patch: Partial<VisibilitySettings>): Promise<VisibilitySettings> {
  const clean: Partial<VisibilitySettings> = {};
  for (const k of ["profilePublic", "showCompanyWork", "showScores"] as const) if (typeof patch[k] === "boolean") clean[k] = patch[k];
  if (env.useMocks) {
    const st = store();
    st.visibility[user.id] = { ...(st.visibility[user.id] ?? { profilePublic: true, showCompanyWork: true, showScores: true }), ...clean };
    return st.visibility[user.id];
  }
  const student = await loadStudent(user.id);
  const next = { ...student.visibility, ...clean };
  await db().studentProfile.update({ where: { userId: user.id }, data: { visibility: next } });
  return next;
}
