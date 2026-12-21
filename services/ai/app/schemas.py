"""Request/response models for every AI-service endpoint.

These models are the source of truth for packages/types/src/ai.gen.ts (H5):
`npm run generate-types` dumps this service's OpenAPI spec and turns it into TypeScript.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Level = Literal["Beginner", "Working", "Strong"]
Difficulty = Literal["Easy", "Medium", "Hard"]
SkillGroup = Literal[
    "Git & GitHub",
    "Languages",
    "Web",
    "Backend & Data",
    "DevOps & Tools",
    "Engineering practice",
]


class SkillLevel(BaseModel):
    name: str
    level: Level
    verified: bool = False


class WeightedSkill(BaseModel):
    name: str
    weight: float = Field(ge=0, le=1)


# --------------------------------------------------------------------------- placement


class OnboardingAnswers(BaseModel):
    newToGit: bool
    contributedOpenSource: bool
    industryProjects: bool


class SkillCheckStepResult(BaseModel):
    id: Literal["fork", "clone", "branch", "edit", "commit", "pr"]
    done: bool
    seconds: int | None = None


class GithubSignals(BaseModel):
    mergedPrsElsewhere: int = 0
    publicRepos: int = 0
    languages: dict[str, int] = Field(default_factory=dict, description="Language -> bytes across public repos")


class PlacementRequest(BaseModel):
    answers: OnboardingAnswers
    steps: list[SkillCheckStepResult]
    timeLimitSeconds: int = 1200
    github: GithubSignals = Field(default_factory=GithubSignals)


class PlacementItem(BaseModel):
    group: SkillGroup
    rung: int = Field(ge=0, le=4)
    reason: str


class PlacementResponse(BaseModel):
    overallRung: int = Field(ge=0, le=4)
    placements: list[PlacementItem]
    totalSeconds: int


# --------------------------------------------------------------------------- matching


class IssueForMatching(BaseModel):
    id: str
    title: str
    skills: list[str]
    language: str = ""
    recentMerges: int = Field(0, description="PRs merged in the repo in the last 30 days")


class StudentForMatching(BaseModel):
    skills: list[SkillLevel]
    gaps: list[str] = Field(default_factory=list)


class MatchIssuesRequest(BaseModel):
    student: StudentForMatching
    issues: list[IssueForMatching]


class RankedIssue(BaseModel):
    id: str
    score: float
    matchPercent: int
    reason: str
    closesGap: str | None
    repoResponsiveness: Literal["fast", "steady", "slow"]
    breakdown: dict[str, float]


class MatchIssuesResponse(BaseModel):
    ranked: list[RankedIssue]


class ApplicantForMatching(BaseModel):
    applicationId: str
    studentId: str
    name: str
    skills: list[SkillLevel]
    proposal: str
    pastRating: float | None = None


class ProblemForMatching(BaseModel):
    title: str
    summary: str
    skills: list[WeightedSkill]
    difficulty: Difficulty


class MatchApplicantsRequest(BaseModel):
    problem: ProblemForMatching
    applicants: list[ApplicantForMatching]


class RankedApplicant(BaseModel):
    applicationId: str
    studentId: str
    score: float
    matchScore: int
    reasons: list[str]
    verifiedSkills: list[str]
    breakdown: dict[str, float]


class MatchApplicantsResponse(BaseModel):
    ranked: list[RankedApplicant]


# --------------------------------------------------------------------------- explainer


class CodeReference(BaseModel):
    path: str
    line: int
    endLine: int | None = None


class ExplainFile(BaseModel):
    path: str
    content: str


class ExplainRequest(BaseModel):
    repo: str
    question: str
    path: str | None = None
    startLine: int | None = None
    endLine: int | None = None
    files: list[ExplainFile] = Field(
        default_factory=list,
        description="Optional file contents; used when the repo isn't indexed in CodeChunk yet.",
    )


class ExplainResponse(BaseModel):
    answer: str
    references: list[CodeReference]
    cached: bool
    source: Literal["llm", "cache", "recorded", "extractive"]


# --------------------------------------------------------------------------- replay


class ReplayFile(BaseModel):
    path: str
    content: str


class ReplayRunRequest(BaseModel):
    replayIssueId: str
    repo: str
    parentCommit: str
    image: str = Field(description="Pre-built Docker image for this repo")
    testCommand: str
    originalFiles: list[ReplayFile]
    files: list[ReplayFile] = Field(description="The student's edited files")
    realDiff: str
    hintsUsed: int = 0
    maxHints: int = 3
    timeoutSeconds: int = 60


class ReplayRunResponse(BaseModel):
    ran: bool
    testsPassed: int
    testsTotal: int
    testOutput: str
    yourDiff: str
    similarity: float
    score: float
    breakdown: dict[str, float]
    explanation: str


# --------------------------------------------------------------------------- explain-back


class RubricItem(BaseModel):
    keywords: list[str]
    expected: str
    hint: str


class ExplainBackQuestion(BaseModel):
    id: str
    kind: Literal["why", "what_if", "what_breaks"]
    text: str
    rubric: RubricItem


class ExplainBackQuestionsRequest(BaseModel):
    diff: str
    context: str = ""
    skill: str = ""


class ExplainBackQuestionsResponse(BaseModel):
    questions: list[ExplainBackQuestion]


class ExplainBackAnswer(BaseModel):
    questionId: str
    answer: str


class ExplainBackGradeRequest(BaseModel):
    diff: str
    questions: list[ExplainBackQuestion]
    answers: list[ExplainBackAnswer]


class ExplainBackGrade(BaseModel):
    questionId: str
    good: bool
    feedback: str


class ExplainBackGradeResponse(BaseModel):
    passed: bool
    grades: list[ExplainBackGrade]
    hint: str | None


# --------------------------------------------------------------------------- problems


class StructureProblemRequest(BaseModel):
    rawText: str = ""
    pdfBase64: str | None = Field(None, description="Optional PDF brief (base64). Read by the LLM; needs LLM_API_KEY.")
    type: Literal["micro_task", "project"]
    knownSkills: list[str] = Field(default_factory=list)


class ProblemCard(BaseModel):
    title: str
    summary: str
    deliverables: list[str]
    skills: list[WeightedSkill]
    dataAvailable: str
    timeline: str
    difficulty: Difficulty
    difficultyReason: str


class StructureProblemResponse(BaseModel):
    card: ProblemCard
    minRung: int


class DifficultyRequest(BaseModel):
    skills: list[WeightedSkill]
    deliverables: list[str]
    timeline: str
    type: Literal["micro_task", "project"]
    skillRarity: dict[str, float] = Field(
        default_factory=dict, description="Skill -> share of students who have it (0-1). Lower = rarer."
    )


class DifficultyResponse(BaseModel):
    difficulty: Difficulty
    reason: str
    points: float


# --------------------------------------------------------------------------- teams + mentors


class WorkStyle(BaseModel):
    communication: Literal["async", "sync", "mixed"]
    hours: Literal["mornings", "evenings", "flexible"]
    teamRole: Literal["lead", "contributor", "either"]


class TeamCandidate(BaseModel):
    studentId: str
    name: str
    skills: list[SkillLevel]
    hoursPerWeek: int
    workStyle: WorkStyle


class TeamSuggestRequest(BaseModel):
    problemSkills: list[WeightedSkill]
    candidates: list[TeamCandidate]
    teamSize: int = Field(4, ge=3, le=4)
    maxTeams: int = 3


class SuggestedTeam(BaseModel):
    memberIds: list[str]
    coverage: float
    missingSkills: list[str]
    levelMix: dict[str, int]
    flags: list[str]


class TeamSuggestResponse(BaseModel):
    teams: list[SuggestedTeam]
    unassigned: list[str]


class MentorCandidate(BaseModel):
    id: str
    name: str
    kind: Literal["faculty", "industry"]
    domain: list[str]
    activeTeams: int
    capacity: int


class MentorSuggestRequest(BaseModel):
    problemSkills: list[WeightedSkill]
    mentors: list[MentorCandidate]


class RankedMentor(BaseModel):
    id: str
    kind: Literal["faculty", "industry"]
    score: float
    reason: str


class MentorSuggestResponse(BaseModel):
    facultyGuide: RankedMentor | None
    mentor: RankedMentor | None
    ranked: list[RankedMentor]


# --------------------------------------------------------------------------- weekly summary


class PrActivity(BaseModel):
    number: int
    title: str
    author: str
    state: Literal["open", "merged", "closed"]


class MilestoneActivity(BaseModel):
    title: str
    status: Literal["todo", "doing", "done"]
    dueDate: str


class WeeklySummaryRequest(BaseModel):
    teamName: str
    weekOf: str
    prs: list[PrActivity]
    commitsByAuthor: dict[str, int] = Field(default_factory=dict)
    checkins: list[str] = Field(default_factory=list)
    milestones: list[MilestoneActivity] = Field(default_factory=list)


class WeeklySummaryResponse(BaseModel):
    lines: list[str] = Field(min_length=5, max_length=5)


# --------------------------------------------------------------------------- indexing


class IndexFile(BaseModel):
    path: str
    content: str


class IndexRepoRequest(BaseModel):
    repo: str
    commit: str
    files: list[IndexFile]


class IndexRepoResponse(BaseModel):
    repo: str
    commit: str
    filesIndexed: int
    filesSkipped: int
    chunks: int
    folderSummaries: int
    embedded: bool
    saved: bool


# --------------------------------------------------------------------------- sandbox bot + issue tags


class SandboxReviewRequest(BaseModel):
    prTitle: str
    prBody: str
    branch: str
    commitMessages: list[str]
    authorName: str = ""


class BotCheck(BaseModel):
    label: str
    passed: bool
    note: str


class SandboxReviewResponse(BaseModel):
    checks: list[BotCheck]
    comment: str


class TagIssueRequest(BaseModel):
    title: str
    body: str
    repoLanguage: str = ""
    knownSkills: list[str] = Field(default_factory=list)


class TagIssueResponse(BaseModel):
    skills: list[str]


# --------------------------------------------------------------------------- health


class HealthResponse(BaseModel):
    ok: bool
    mocks: bool
    database: bool
    redis: bool
    llm: Literal["anthropic", "ollama", "recorded-only", "none"]
    embeddings: bool
    docker: bool
