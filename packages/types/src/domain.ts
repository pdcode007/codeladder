/**
 * CodeLadder web API contract.
 *
 * Every /api route in apps/web returns one of these shapes, whether it reads
 * mock data (USE_MOCKS=true) or the database and AI service.
 * AI-service request/response shapes are generated into ./ai.gen.ts (H5).
 */

/* ------------------------------------------------------------------ */
/* Core enums                                                          */
/* ------------------------------------------------------------------ */

export type Role = "student" | "company" | "mentor" | "admin";

/** 0 = not placed, 1 = Git basics, 2 = open source, 3 = company micro-tasks, 4 = industry projects. */
export type Rung = 0 | 1 | 2 | 3 | 4;

export type SkillLevel = "Beginner" | "Working" | "Strong";

export const SKILL_GROUPS = [
  "Git & GitHub",
  "Languages",
  "Web",
  "Backend & Data",
  "DevOps & Tools",
  "Engineering practice",
] as const;
export type SkillGroup = (typeof SKILL_GROUPS)[number];

export type Difficulty = "Easy" | "Medium" | "Hard";

export type EvidenceType = "replay" | "pr" | "explain_back" | "company_rating" | "mentor_note";

export type ProblemType = "micro_task" | "project";
export type ProblemStatus = "draft" | "open" | "in_progress" | "review" | "closed";
export type ApplicationStatus = "pending" | "shortlisted" | "accepted" | "rejected";
export type MilestoneStatus = "todo" | "doing" | "done";
export type ContributionStatus = "open" | "merged" | "closed";

/* ------------------------------------------------------------------ */
/* Users, students, skills                                             */
/* ------------------------------------------------------------------ */

export interface Person {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string | null;
  /** Short line under the name, e.g. "Faculty, CSE" or "Senior engineer at Nimbus". */
  title?: string;
}

export interface WorkStyle {
  /** "async" = prefers written updates; "sync" = prefers calls. */
  communication: "async" | "sync" | "mixed";
  /** Preferred working hours. */
  hours: "mornings" | "evenings" | "flexible";
  /** Leads, follows or either. */
  teamRole: "lead" | "contributor" | "either";
}

export interface OnboardingAnswers {
  newToGit: boolean;
  contributedOpenSource: boolean;
  industryProjects: boolean;
}

export interface VisibilitySettings {
  profilePublic: boolean;
  showCompanyWork: boolean;
  showScores: boolean;
}

export interface Student extends Person {
  college: string;
  year: number;
  branch: string;
  bio: string;
  currentRung: Rung;
  hoursPerWeek: number;
  workStyle: WorkStyle;
  onboardingAnswers: OnboardingAnswers | null;
  visibility: VisibilitySettings;
  githubUrl: string;
  joinedAt: string;
}

export interface Skill {
  id: string;
  name: string;
  group: SkillGroup;
  aliases: string[];
}

export interface StudentSkill {
  skillId: string;
  name: string;
  group: SkillGroup;
  rung: Rung;
  level: SkillLevel;
  verified: boolean;
  evidenceCount: number;
}

export interface Evidence {
  id: string;
  studentId: string;
  skillId: string;
  type: EvidenceType;
  title: string;
  url: string | null;
  /** 0–100 for replay/explain-back, 1–5 for company ratings, null otherwise. */
  score: number | null;
  isPrivate: boolean;
  /** For company ratings: who verified it. */
  verifiedBy?: string | null;
  createdAt: string;
}

export interface Activity {
  id: string;
  kind: "lesson" | "replay" | "pr" | "explain_back" | "rating" | "application" | "milestone";
  title: string;
  detail: string;
  href?: string;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* /me, dashboard, gaps                                                */
/* ------------------------------------------------------------------ */

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: Role;
  avatarUrl?: string | null;
  /** Set when an admin is viewing the app as this user (H7). */
  impersonatedBy?: string | null;
}

export interface NextStep {
  title: string;
  description: string;
  href: string;
  cta: string;
  rung: Rung;
}

export interface MeResponse {
  user: SessionUser;
  student: Student | null;
  nextStep: NextStep | null;
  recentActivity: Activity[];
  stats: { verifiedSkills: number; mergedPrs: number; replaysPassed: number; companyRatings: number };
}

export interface GapAction {
  kind: "lesson" | "replay" | "issue" | "task";
  id: string;
  title: string;
  href: string;
}

export interface SkillGap {
  skillId: string;
  name: string;
  group: SkillGroup;
  /** e.g. "Rung 4" or "Nimbus Labs: Payment retries". */
  neededFor: string;
  currentLevel: SkillLevel | null;
  action: GapAction;
}

export interface WhatIf {
  skill: string;
  unlocks: number;
  label: string;
}

export interface GapsResponse {
  currentRung: Rung;
  nextRung: Rung;
  gaps: SkillGap[];
  whatIf: WhatIf[];
}

/* ------------------------------------------------------------------ */
/* Onboarding + skill check (F2, F3)                                   */
/* ------------------------------------------------------------------ */

export interface SkillCheckStep {
  id: "fork" | "clone" | "branch" | "edit" | "commit" | "pr";
  label: string;
  hint: string;
  done: boolean;
  /** Seconds the student took for this step (from the webhook). */
  seconds?: number | null;
}

export interface SkillCheckTask {
  id: string;
  variant: "beginner" | "standard" | "advanced";
  title: string;
  instructions: string;
  repoUrl: string;
  timeLimitMinutes: number;
  steps: SkillCheckStep[];
}

export interface Placement {
  group: SkillGroup;
  rung: Rung;
  reason: string;
}

export interface SkillCheckResult {
  overallRung: Rung;
  placements: Placement[];
  totalSeconds: number;
}

/* ------------------------------------------------------------------ */
/* Rung 1 lessons + sandbox (F4)                                       */
/* ------------------------------------------------------------------ */

export interface LessonStep {
  id: string;
  title: string;
  /** Markdown body. */
  body: string;
  command?: string;
}

export interface Lesson {
  id: string;
  order: number;
  title: string;
  summary: string;
  durationMinutes: number;
  steps: LessonStep[];
  completedStepIds: string[];
}

export interface BotCheck {
  label: string;
  passed: boolean;
  note: string;
}

export interface SandboxReview {
  prNumber: number;
  prTitle: string;
  branch: string;
  url: string;
  checks: BotCheck[];
  comment: string;
  createdAt: string;
}

export interface LessonsResponse {
  lessons: Lesson[];
  sandbox: { repoUrl: string; latestReview: SandboxReview | null };
}

/* ------------------------------------------------------------------ */
/* Repo files + explainer (F7)                                         */
/* ------------------------------------------------------------------ */

export interface RepoFile {
  path: string;
  language: string;
  content: string;
}

export interface RepoTreeNode {
  name: string;
  path: string;
  type: "file" | "dir";
  children?: RepoTreeNode[];
}

export interface CodeReference {
  path: string;
  line: number;
  endLine?: number;
}

export interface ExplainRequest {
  repo: string;
  question: string;
  path?: string;
  startLine?: number;
  endLine?: number;
}

export interface ExplainResponse {
  answer: string;
  references: CodeReference[];
  cached: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  references?: CodeReference[];
}

/* ------------------------------------------------------------------ */
/* Replay mode (F5)                                                    */
/* ------------------------------------------------------------------ */

export interface ReplayIssue {
  id: string;
  repo: string;
  issueNumber: number;
  title: string;
  body: string;
  language: string;
  difficulty: Difficulty;
  estimatedMinutes: number;
  skills: string[];
  fixPrNumber: number;
  parentCommit: string;
  filesChanged: string[];
  testCommand: string;
  hints: string[];
  /** Best score so far for the current student, if attempted. */
  bestScore: number | null;
}

export interface ReplayWorkspace {
  issue: ReplayIssue;
  tree: RepoTreeNode[];
  files: RepoFile[];
}

export interface ReplayAttemptRequest {
  files: { path: string; content: string }[];
  hintsUsed: number;
}

export interface ReplayRunResult {
  attemptId: string;
  testsPassed: number;
  testsTotal: number;
  testOutput: string;
  yourDiff: string;
  realDiff: string;
  similarity: number;
  hintsUsed: number;
  score: number;
  breakdown: { tests: number; similarity: number; hints: number };
  explanation: string;
  /** Present when the attempt passed and an explain-back was created. */
  explainBackId: string | null;
}

/* ------------------------------------------------------------------ */
/* Live issues (F6)                                                    */
/* ------------------------------------------------------------------ */

export interface LiveIssue {
  id: string;
  repo: string;
  issueNumber: number;
  title: string;
  body: string;
  labels: string[];
  skills: string[];
  language: string;
  url: string;
  matchPercent: number;
  reason: string;
  /** Closes one of the student's gaps. */
  closesGap: string | null;
  repoResponsiveness: "fast" | "steady" | "slow";
  comments: number;
  lastSynced: string;
}

export interface IssueWorkspace {
  issue: LiveIssue;
  checklist: { id: string; label: string; done: boolean }[];
  tree: RepoTreeNode[];
  files: RepoFile[];
}

/* ------------------------------------------------------------------ */
/* Explain-back (F8)                                                   */
/* ------------------------------------------------------------------ */

export interface ExplainBackQuestion {
  id: string;
  kind: "why" | "what_if" | "what_breaks";
  text: string;
}

export interface ExplainBackGrade {
  questionId: string;
  good: boolean;
  feedback: string;
}

export interface ExplainBack {
  id: string;
  sourceType: "replay" | "pr";
  sourceId: string;
  sourceTitle: string;
  skill: string;
  diff: string;
  questions: ExplainBackQuestion[];
  status: "pending" | "passed" | "retry" | "failed";
  attempts: number;
  maxAttempts: number;
  grades: ExplainBackGrade[];
  hint: string | null;
}

export interface ExplainBackAnswerRequest {
  answers: { questionId: string; answer: string }[];
}

/* ------------------------------------------------------------------ */
/* Profile (F10)                                                       */
/* ------------------------------------------------------------------ */

export interface ProfileSkill extends StudentSkill {
  evidence: Evidence[];
}

export interface Profile {
  student: Student;
  skills: ProfileSkill[];
  stats: MeResponse["stats"];
}

/* ------------------------------------------------------------------ */
/* Companies, problems, applications, ratings (F11–F14)                */
/* ------------------------------------------------------------------ */

export interface Company {
  id: string;
  name: string;
  website: string;
  verified: boolean;
  about: string;
  domain: string;
}

export interface WeightedSkill {
  name: string;
  /** 0–1, how important the skill is for this problem. */
  weight: number;
}

export interface ProblemCard {
  title: string;
  summary: string;
  deliverables: string[];
  skills: WeightedSkill[];
  dataAvailable: string;
  timeline: string;
  difficulty: Difficulty;
  difficultyReason: string;
}

export interface Problem {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  rawText: string;
  card: ProblemCard;
  type: ProblemType;
  minRung: Rung;
  difficulty: Difficulty;
  status: ProblemStatus;
  applicantsCount: number;
  createdAt: string;
  /** Student view only: whether the current student's rung is high enough. */
  locked?: boolean;
  /** Student view only: whether the current student already applied. */
  applied?: boolean;
  /** Student view only: status of the current student's application, if any. */
  applicationStatus?: ApplicationStatus | null;
  /** Student view only: id of the student's submission for this problem, if any. */
  submissionId?: string | null;
}

export interface ProblemDraftRequest {
  rawText: string;
  type: ProblemType;
}

export interface ProblemDraftResponse {
  problem: Problem;
}

export interface ApplyRequest {
  proposal: string;
  teamId?: string;
}

export interface Applicant {
  applicationId: string;
  student: Pick<Student, "id" | "name" | "username" | "avatarUrl" | "college" | "year" | "branch" | "currentRung">;
  proposal: string;
  matchScore: number;
  reasons: string[];
  verifiedSkills: string[];
  status: ApplicationStatus;
  pastRating: number | null;
}

export interface ApplicantsResponse {
  problem: Problem;
  applicants: Applicant[];
}

export interface Submission {
  id: string;
  problem: Problem;
  student: Pick<Student, "id" | "name" | "username">;
  summary: string;
  prUrl: string;
  diff: string;
  submittedAt: string;
  explainBackPassed: boolean;
  rating: Rating | null;
}

export interface RatingRequest {
  submissionId: string;
  stars: number;
  feedback: string;
  hireInterest: boolean;
}

export interface Rating {
  id: string;
  problemId: string;
  studentId: string;
  stars: number;
  feedback: string;
  hireInterest: boolean;
  createdAt: string;
}

export interface RatingResponse {
  rating: Rating;
  /** Skills whose rung went up because of this rating. */
  unlocked: { skill: string; rung: Rung }[];
}

/* ------------------------------------------------------------------ */
/* Teams, milestones, summaries (F15–F18)                              */
/* ------------------------------------------------------------------ */

export interface TeamMember {
  studentId: string;
  name: string;
  username: string;
  role: string;
  level: SkillLevel;
  topSkills: string[];
}

export interface Milestone {
  id: string;
  teamId: string;
  title: string;
  dueDate: string;
  status: MilestoneStatus;
  evidenceUrl: string | null;
  needsSignoff: boolean;
  signedOff: boolean;
}

export interface WeeklySummary {
  teamId: string;
  weekOf: string;
  lines: string[];
}

export interface Team {
  id: string;
  name: string;
  problemId: string;
  problemTitle: string;
  companyName: string;
  repoUrl: string;
  members: TeamMember[];
  facultyGuide: Person;
  mentor: Person;
  milestones: Milestone[];
  weeklySummary: WeeklySummary | null;
  progress: number;
}

export interface MilestoneCreateRequest {
  teamId: string;
  title: string;
  dueDate: string;
}

export interface MilestoneUpdateRequest {
  status?: MilestoneStatus;
  signedOff?: boolean;
  evidenceUrl?: string | null;
}

export interface MentorDashboard {
  mentor: Person;
  teams: Team[];
  pendingSignoffs: (Milestone & { teamName: string })[];
}

export interface CompanyDashboard {
  company: Company;
  problems: Problem[];
  activeTeams: Team[];
  pendingReviews: { id: string; problemTitle: string; studentName: string; submittedAt: string }[];
  stats: { openProblems: number; totalApplicants: number; activeTeams: number; avgRating: number | null };
}

/* ------------------------------------------------------------------ */
/* Notifications (F19), status (H12), admin (H6–H8)                    */
/* ------------------------------------------------------------------ */

export interface AppNotification {
  id: string;
  kind: "task_accepted" | "pr_merged" | "explain_back_ready" | "rating_received";
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
}

export interface StatusCheck {
  name: "database" | "redis" | "ai_service" | "github" | "llm";
  ok: boolean;
  latencyMs: number | null;
  detail: string;
}

export interface StatusResponse {
  mocks: boolean;
  checkedAt: string;
  checks: StatusCheck[];
}

export const FEATURE_FLAGS = [
  "replay",
  "liveIssues",
  "explainBack",
  "teamFormation",
  "mentorMatching",
  "milestones",
  "weeklySummary",
  "notifications",
] as const;
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];
export type FeatureFlags = Record<FeatureFlag, boolean>;

export interface AdminUser {
  id: string;
  name: string;
  username: string;
  role: Role;
  email: string | null;
  createdAt: string;
}

/** Standard error body for every /api route (H10). */
export interface ApiError {
  error: { code: string; message: string; requestId: string };
}
