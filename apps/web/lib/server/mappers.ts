import type {
  Difficulty,
  Evidence,
  EvidenceType,
  Milestone,
  OnboardingAnswers,
  Problem,
  ProblemCard,
  ReplayIssue,
  RepoFile,
  Rung,
  SkillGroup,
  SkillLevel,
  Student,
  StudentSkill,
  Team,
  VisibilitySettings,
  WorkStyle,
} from "@codeladder/types";
import type { Prisma } from "@/generated/prisma/client";

const DEFAULT_VISIBILITY: VisibilitySettings = { profilePublic: true, showCompanyWork: true, showScores: true };
const DEFAULT_WORKSTYLE: WorkStyle = { communication: "mixed", hours: "flexible", teamRole: "either" };

export type UserWithProfile = Prisma.UserGetPayload<{ include: { studentProfile: true; college: true } }>;

export function toStudent(u: UserWithProfile): Student {
  const p = u.studentProfile;
  return {
    id: u.id,
    name: u.name ?? u.githubUsername ?? "Student",
    username: u.githubUsername ?? u.id,
    avatarUrl: u.image,
    title: p ? `${ordinal(p.year)}-year ${p.branch}`.trim() : undefined,
    college: u.college?.name ?? "",
    year: p?.year ?? 1,
    branch: p?.branch ?? "",
    bio: p?.bio ?? "",
    currentRung: (p?.currentRung ?? 0) as Rung,
    hoursPerWeek: p?.hoursPerWeek ?? 6,
    workStyle: (p?.workStyle as WorkStyle | null) ?? DEFAULT_WORKSTYLE,
    onboardingAnswers: (p?.onboardingAnswers as OnboardingAnswers | null) ?? null,
    visibility: { ...DEFAULT_VISIBILITY, ...((p?.visibility as Partial<VisibilitySettings> | null) ?? {}) },
    githubUrl: u.githubUsername ? `https://github.com/${u.githubUsername}` : "",
    joinedAt: u.createdAt.toISOString(),
  };
}

function ordinal(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

export type StudentSkillRow = Prisma.StudentSkillGetPayload<{ include: { skill: true } }>;

export function toStudentSkill(row: StudentSkillRow, evidenceCount = 0): StudentSkill {
  return {
    skillId: row.skillId,
    name: row.skill.name,
    group: row.skill.group as SkillGroup,
    rung: row.rung as Rung,
    level: row.level as SkillLevel,
    verified: row.verified,
    evidenceCount,
  };
}

export function toEvidence(row: Prisma.EvidenceGetPayload<object>): Evidence {
  return {
    id: row.id,
    studentId: row.studentId,
    skillId: row.skillId,
    type: row.type as EvidenceType,
    title: row.title,
    url: row.url,
    score: row.score,
    isPrivate: row.isPrivate,
    verifiedBy: row.verifiedBy,
    createdAt: row.createdAt.toISOString(),
  };
}

export type ProblemRow = Prisma.ProblemGetPayload<{ include: { company: true; _count: { select: { applications: true } } } }>;

export function toProblem(row: ProblemRow): Problem {
  return {
    id: row.id,
    companyId: row.companyId,
    companyName: row.company.name,
    title: row.title,
    rawText: row.rawText,
    card: row.card as unknown as ProblemCard,
    type: row.type,
    minRung: row.minRung as Rung,
    difficulty: row.difficulty as Difficulty,
    status: row.status,
    applicantsCount: row._count.applications,
    createdAt: row.createdAt.toISOString(),
  };
}

export const problemInclude = { company: true, _count: { select: { applications: true } } } as const;

export function toReplayIssue(row: Prisma.ReplayIssueGetPayload<object>, bestScore: number | null): ReplayIssue {
  return {
    id: row.id,
    repo: row.repo,
    issueNumber: row.issueNumber,
    title: row.title,
    body: row.body,
    language: row.language,
    difficulty: row.difficulty as Difficulty,
    estimatedMinutes: row.estimatedMinutes,
    skills: row.skills,
    fixPrNumber: row.fixPrNumber,
    parentCommit: row.parentCommit,
    filesChanged: row.filesChanged,
    testCommand: row.testCommand,
    hints: row.hints,
    bestScore,
  };
}

export function replayFiles(row: { files: Prisma.JsonValue }): RepoFile[] {
  return Array.isArray(row.files) ? (row.files as unknown as RepoFile[]) : [];
}

export function toMilestone(row: Prisma.MilestoneGetPayload<object>): Milestone {
  return {
    id: row.id,
    teamId: row.teamId,
    title: row.title,
    dueDate: row.dueDate.toISOString().slice(0, 10),
    status: row.status,
    evidenceUrl: row.evidenceUrl,
    needsSignoff: row.needsSignoff,
    signedOff: row.signedOff,
  };
}

export const teamInclude = {
  problem: { include: { company: true } },
  facultyGuide: { include: { mentorProfile: true } },
  mentor: { include: { mentorProfile: true } },
  members: { include: { student: { include: { skills: { include: { skill: true } } } } } },
  milestones: { orderBy: { dueDate: "asc" } },
  summaries: { orderBy: { weekOf: "desc" }, take: 1 },
} as const;

export type TeamRow = Prisma.TeamGetPayload<{ include: typeof teamInclude }>;

const LEVEL_RANK: Record<string, number> = { Beginner: 1, Working: 2, Strong: 3 };

export function toTeam(row: TeamRow): Team {
  const person = (u: TeamRow["facultyGuide"]) =>
    u
      ? { id: u.id, name: u.name ?? u.githubUsername ?? "Mentor", username: u.githubUsername ?? u.id, avatarUrl: u.image, title: u.mentorProfile?.title ?? "" }
      : { id: "", name: "Not assigned yet", username: "", title: "" };
  const milestones = row.milestones.map(toMilestone);
  const done = milestones.filter((m) => m.status === "done").length;
  return {
    id: row.id,
    name: row.name,
    problemId: row.problemId,
    problemTitle: row.problem.title,
    companyName: row.problem.company.name,
    repoUrl: row.repoUrl,
    members: row.members.map((m) => {
      const skills = [...m.student.skills].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
      const top = skills[0]?.level ?? "Beginner";
      return {
        studentId: m.studentId,
        name: m.student.name ?? m.student.githubUsername ?? "Student",
        username: m.student.githubUsername ?? m.studentId,
        role: m.role,
        level: top as SkillLevel,
        topSkills: skills.slice(0, 3).map((s) => s.skill.name),
      };
    }),
    facultyGuide: person(row.facultyGuide),
    mentor: person(row.mentor),
    milestones,
    weeklySummary: row.summaries[0]
      ? { teamId: row.id, weekOf: row.summaries[0].weekOf.toISOString().slice(0, 10), lines: row.summaries[0].lines }
      : null,
    progress: milestones.length ? Math.round((done / milestones.length) * 100) : 0,
  };
}
