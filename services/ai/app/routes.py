"""All AI-service endpoints. With USE_MOCKS=true each returns a fixed example (H1);
otherwise the real logic in app/logic runs."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from . import mocks
from .config import settings
from .logic import explain as explain_logic
from .logic import explainback, indexing, matching, placement, problems, replay, sandbox, summary, teams
from .schemas import (
    DifficultyRequest,
    DifficultyResponse,
    ExplainBackGradeRequest,
    ExplainBackGradeResponse,
    ExplainBackQuestionsRequest,
    ExplainBackQuestionsResponse,
    ExplainRequest,
    ExplainResponse,
    IndexRepoRequest,
    IndexRepoResponse,
    MatchApplicantsRequest,
    MatchApplicantsResponse,
    MatchIssuesRequest,
    MatchIssuesResponse,
    MentorSuggestRequest,
    MentorSuggestResponse,
    PlacementRequest,
    PlacementResponse,
    ReplayRunRequest,
    ReplayRunResponse,
    SandboxReviewRequest,
    SandboxReviewResponse,
    StructureProblemRequest,
    StructureProblemResponse,
    TagIssueRequest,
    TagIssueResponse,
    TeamSuggestRequest,
    TeamSuggestResponse,
    WeeklySummaryRequest,
    WeeklySummaryResponse,
)

router = APIRouter()


@router.post("/placement", response_model=PlacementResponse, tags=["F3"])
def post_placement(req: PlacementRequest) -> PlacementResponse:
    return mocks.PLACEMENT if settings.use_mocks else placement.place(req)


@router.post("/match/issues", response_model=MatchIssuesResponse, tags=["F6"])
def post_match_issues(req: MatchIssuesRequest) -> MatchIssuesResponse:
    # Ranking is deterministic and cheap, so mocks reuse the real formula on the given input.
    return matching.rank_issues(req)


@router.post("/match/applicants", response_model=MatchApplicantsResponse, tags=["F12"])
def post_match_applicants(req: MatchApplicantsRequest) -> MatchApplicantsResponse:
    return matching.rank_applicants(req)


@router.post("/explain", response_model=ExplainResponse, tags=["F7"])
def post_explain(req: ExplainRequest) -> ExplainResponse:
    return mocks.EXPLAIN if settings.use_mocks else explain_logic.explain(req)


@router.post("/replay/run", response_model=ReplayRunResponse, tags=["F5"])
def post_replay_run(req: ReplayRunRequest) -> ReplayRunResponse:
    return mocks.REPLAY_RUN if settings.use_mocks else replay.run(req)


@router.post("/explain-back/questions", response_model=ExplainBackQuestionsResponse, tags=["F8"])
def post_explainback_questions(req: ExplainBackQuestionsRequest) -> ExplainBackQuestionsResponse:
    return mocks.QUESTIONS if settings.use_mocks else explainback.questions(req)


@router.post("/explain-back/grade", response_model=ExplainBackGradeResponse, tags=["F8"])
def post_explainback_grade(req: ExplainBackGradeRequest) -> ExplainBackGradeResponse:
    return mocks.GRADE_PASS if settings.use_mocks else explainback.grade(req)


@router.post("/problems/structure", response_model=StructureProblemResponse, tags=["F11"])
def post_problem_structure(req: StructureProblemRequest) -> StructureProblemResponse:
    if settings.use_mocks:
        return mocks.PROBLEM_CARD
    if not req.rawText.strip() and not req.pdfBase64:
        raise HTTPException(status_code=422, detail="Send rawText or pdfBase64.")
    try:
        return problems.structure(req)
    except problems.PdfNeedsLlm as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/problems/difficulty", response_model=DifficultyResponse, tags=["F14"])
def post_problem_difficulty(req: DifficultyRequest) -> DifficultyResponse:
    return problems.estimate_difficulty(req)


@router.post("/teams/suggest", response_model=TeamSuggestResponse, tags=["F15"])
def post_teams_suggest(req: TeamSuggestRequest) -> TeamSuggestResponse:
    return teams.suggest_teams(req)


@router.post("/mentors/suggest", response_model=MentorSuggestResponse, tags=["F16"])
def post_mentors_suggest(req: MentorSuggestRequest) -> MentorSuggestResponse:
    return teams.suggest_mentors(req)


@router.post("/summary/weekly", response_model=WeeklySummaryResponse, tags=["F18"])
def post_summary_weekly(req: WeeklySummaryRequest) -> WeeklySummaryResponse:
    return mocks.WEEKLY if settings.use_mocks else summary.weekly(req)


@router.post("/index/repo", response_model=IndexRepoResponse, tags=["F7", "H9"])
def post_index_repo(req: IndexRepoRequest) -> IndexRepoResponse:
    if settings.use_mocks:
        return IndexRepoResponse(repo=req.repo, commit=req.commit, filesIndexed=len(req.files), filesSkipped=0, chunks=len(req.files) * 3, folderSummaries=2, embedded=False, saved=False)
    return indexing.index_repo(req)


@router.post("/sandbox/review", response_model=SandboxReviewResponse, tags=["F4"])
def post_sandbox_review(req: SandboxReviewRequest) -> SandboxReviewResponse:
    return mocks.SANDBOX if settings.use_mocks else sandbox.review(req)


@router.post("/issues/tag", response_model=TagIssueResponse, tags=["F6"])
def post_issue_tag(req: TagIssueRequest) -> TagIssueResponse:
    return problems.tag_issue(req)
