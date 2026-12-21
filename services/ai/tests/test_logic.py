"""Acceptance checks from the build plan that can run without external services."""

from fastapi.testclient import TestClient

from app.main import app
from app.logic import explainback, matching, placement, problems, replay, summary, teams
from app.schemas import (
    ApplicantForMatching,
    DifficultyRequest,
    ExplainBackAnswer,
    ExplainBackGradeRequest,
    GithubSignals,
    IssueForMatching,
    MatchApplicantsRequest,
    MatchIssuesRequest,
    OnboardingAnswers,
    PlacementRequest,
    ProblemForMatching,
    PrActivity,
    ReplayFile,
    ReplayRunRequest,
    SandboxReviewRequest,
    SkillCheckStepResult,
    SkillLevel,
    StructureProblemRequest,
    StudentForMatching,
    TeamCandidate,
    TeamSuggestRequest,
    WeeklySummaryRequest,
    WeightedSkill,
    WorkStyle,
)

client = TestClient(app)
STEPS = ["fork", "clone", "branch", "edit", "commit", "pr"]


def _steps(done: bool = True):
    return [SkillCheckStepResult(id=s, done=done, seconds=60) for s in STEPS]


# Step 4.2 check -------------------------------------------------------------
def test_new_github_user_lands_on_rung_1_for_git():
    res = placement.place(
        PlacementRequest(answers=OnboardingAnswers(newToGit=True, contributedOpenSource=False, industryProjects=False), steps=_steps())
    )
    git = next(p for p in res.placements if p.group == "Git & GitHub")
    assert git.rung == 1 and res.overallRung == 1


def test_user_with_merged_prs_skips_to_rung_2():
    res = placement.place(
        PlacementRequest(
            answers=OnboardingAnswers(newToGit=False, contributedOpenSource=True, industryProjects=False),
            steps=_steps(),
            github=GithubSignals(mergedPrsElsewhere=3, languages={"TypeScript": 50000}),
        )
    )
    assert res.overallRung == 2
    assert next(p for p in res.placements if p.group == "Languages").rung == 2


# Step 4.6 check -------------------------------------------------------------
ISSUES = [
    IssueForMatching(id="ts", title="Fix discount", skills=["TypeScript", "Unit testing"], recentMerges=15),
    IssueForMatching(id="py", title="Add pagination", skills=["Python", "FastAPI"], recentMerges=10),
    IssueForMatching(id="docker", title="Non-root Dockerfile", skills=["Docker"], recentMerges=4),
]


def test_two_students_see_differently_ordered_issues_with_reasons():
    ts_dev = StudentForMatching(skills=[SkillLevel(name="TypeScript", level="Strong", verified=True), SkillLevel(name="Unit testing", level="Working")])
    py_dev = StudentForMatching(skills=[SkillLevel(name="Python", level="Strong", verified=True), SkillLevel(name="FastAPI", level="Working")], gaps=["Docker"])
    a = matching.rank_issues(MatchIssuesRequest(student=ts_dev, issues=ISSUES)).ranked
    b = matching.rank_issues(MatchIssuesRequest(student=py_dev, issues=ISSUES)).ranked
    assert a[0].id == "ts"
    assert b[0].id == "py"
    assert [r.id for r in a] != [r.id for r in b]
    assert all(r.reason for r in a + b)
    assert next(r for r in b if r.id == "docker").closesGap == "Docker"


# Step 4.10 check ------------------------------------------------------------
def test_strongest_applicant_ranks_first():
    problem = ProblemForMatching(
        title="Webhook retries with exponential backoff",
        summary="Add retries with backoff and jitter to the Node webhook sender and record failures in Redis, with tests.",
        skills=[WeightedSkill(name="Node.js", weight=0.9), WeightedSkill(name="Redis", weight=0.7), WeightedSkill(name="Unit testing", weight=0.6)],
        difficulty="Medium",
    )
    strong = ApplicantForMatching(
        applicationId="a1", studentId="s2", name="Diya",
        skills=[SkillLevel(name="Node.js", level="Strong", verified=True), SkillLevel(name="Redis", level="Working", verified=True), SkillLevel(name="Unit testing", level="Strong", verified=True)],
        proposal="Retry queue with exponential backoff and jitter, dead-letter list in Redis, tests for the backoff schedule.",
        pastRating=4.8,
    )
    weak = ApplicantForMatching(
        applicationId="a2", studentId="s6", name="Sneha",
        skills=[SkillLevel(name="React", level="Working", verified=True)],
        proposal="I can do this.",
    )
    ranked = matching.rank_applicants(MatchApplicantsRequest(problem=problem, applicants=[weak, strong])).ranked
    assert ranked[0].studentId == "s2"
    assert any("Verified" in r for r in ranked[0].reasons)
    assert any("Missing" in r for r in ranked[1].reasons)


# Step 4.5 check -------------------------------------------------------------
ORIGINAL = "return Math.floor((subtotal * discount.value) / 100);\n"
REAL = "--- a/src/discount.ts\n+++ b/src/discount.ts\n@@ -1 +1,2 @@\n-return Math.floor((subtotal * discount.value) / 100);\n+const percent = Math.min(Math.max(discount.value, 0), 100);\n+return Math.round((subtotal * percent) / 100);\n"


def _replay(files):
    return ReplayRunRequest(
        replayIssueId="rp1", repo="tinyshop/cart-utils", parentCommit="abc", image="codeladder/replay-cart-utils",
        testCommand="npx vitest run", originalFiles=[ReplayFile(path="src/discount.ts", content=ORIGINAL)],
        files=files, realDiff=REAL,
    )


def test_empty_replay_attempt_fails_cleanly():
    res = replay.run(_replay([ReplayFile(path="src/discount.ts", content=ORIGINAL)]))
    assert res.score == 0 and res.testsPassed == 0 and not res.ran and res.yourDiff == ""


def test_replay_without_docker_reports_sandbox_unavailable():
    fixed = "const percent = Math.min(Math.max(discount.value, 0), 100);\nreturn Math.round((subtotal * percent) / 100);\n"
    res = replay.run(_replay([ReplayFile(path="src/discount.ts", content=fixed)]))
    assert not res.ran and "Docker" in res.testOutput
    assert res.similarity > 0.9


def test_replay_score_weights():
    assert replay.parse_test_counts(" Tests  5 passed | 1 failed (6)", 1) == (5, 6)
    assert replay.parse_test_counts("===== 4 passed, 2 failed in 0.3s =====", 1) == (4, 6)
    assert replay.parse_test_counts("Tests: 1 failed, 5 passed, 6 total", 1) == (5, 6)


# Step 4.7 check -------------------------------------------------------------
def test_correct_explanation_passes_and_vague_or_copied_fails():
    qs = explainback.fallback_questions(REAL)
    assert [q.kind for q in qs] == ["why", "what_if", "what_breaks"]
    good = [
        ExplainBackAnswer(questionId="q1", answer="Math.floor always rounds down so 999.9 became 999; Math.round goes to the nearest paisa, 1000, which is what the issue expects."),
        ExplainBackAnswer(questionId="q2", answer="A percent of 150 would now be clamped to 100 by Math.min, so the discount equals the subtotal instead of going negative; a negative value is clamped to 0."),
        ExplainBackAnswer(questionId="q3", answer="The new test for 9999 paise at 10% would fail again because the total would be one paisa short."),
    ]
    assert explainback.grade(ExplainBackGradeRequest(diff=REAL, questions=qs, answers=good)).passed
    vague = [ExplainBackAnswer(questionId=q.id, answer="It makes the code better and fixes the bug.") for q in qs]
    copied = [ExplainBackAnswer(questionId=q.id, answer=q.text) for q in qs]
    res = explainback.grade(ExplainBackGradeRequest(diff=REAL, questions=qs, answers=vague))
    assert not res.passed and res.hint
    assert not explainback.grade(ExplainBackGradeRequest(diff=REAL, questions=qs, answers=copied)).passed


# Step 4.9 check -------------------------------------------------------------
def test_messy_paragraph_becomes_card():
    raw = "our webhook sender just fires once and if the merchant server is down we lose the event. need retries, maybe 5 tries, backoff, and log failures somewhere we can see. node + redis. tests pls"
    res = problems.structure(StructureProblemRequest(rawText=raw, type="micro_task"))
    names = [s.name for s in res.card.skills]
    assert "Redis" in names and "Node.js" in names
    assert res.minRung == 3 and res.card.title and len(res.card.deliverables) >= 3
    assert res.card.difficulty in {"Easy", "Medium", "Hard"} and res.card.difficultyReason
    assert problems.structure(StructureProblemRequest(rawText=raw, type="project")).minRung == 4


def test_difficulty_rubric():
    easy = problems.estimate_difficulty(DifficultyRequest(skills=[WeightedSkill(name="React", weight=0.8)], deliverables=["Fix"], timeline="2 weeks", type="micro_task"))
    hard = problems.estimate_difficulty(DifficultyRequest(
        skills=[WeightedSkill(name=n, weight=0.8) for n in ["Redis", "Kubernetes", "Docker", "Go", "PostgreSQL", "CI/CD"]],
        deliverables=["a", "b", "c", "d", "e"], timeline="6 weeks", type="project"))
    assert easy.difficulty == "Easy" and hard.difficulty == "Hard"


# Step 4.12 check ------------------------------------------------------------
def _cand(i, level, skills, hours=10, comm="async", h="evenings"):
    return TeamCandidate(studentId=f"s{i}", name=f"S{i}", skills=[SkillLevel(name=s, level=level, verified=True) for s in skills], hoursPerWeek=hours, workStyle=WorkStyle(communication=comm, hours=h, teamRole="either"))


def test_teams_cover_skills_and_dont_stack_strong_students():
    req = TeamSuggestRequest(
        problemSkills=[WeightedSkill(name=n, weight=0.8) for n in ["React", "FastAPI", "PostgreSQL", "Data visualisation"]],
        candidates=[
            _cand(1, "Strong", ["React", "Data visualisation"]),
            _cand(2, "Strong", ["FastAPI", "PostgreSQL"]),
            _cand(3, "Strong", ["React", "FastAPI"]),
            _cand(4, "Working", ["PostgreSQL"]),
            _cand(5, "Working", ["Data visualisation", "React"]),
            _cand(6, "Beginner", ["React"], comm="sync", h="mornings"),
        ],
        teamSize=3,
        maxTeams=2,
    )
    res = teams.suggest_teams(req)
    assert res.teams
    for t in res.teams:
        assert t.levelMix.get("Strong", 0) < 3
    assert res.teams[0].coverage >= 0.75


def test_weekly_summary_has_five_lines():
    res = summary.weekly(WeeklySummaryRequest(
        teamName="Sprout", weekOf="2026-12-14",
        prs=[PrActivity(number=12, title="Yield chart", author="aarav", state="merged"), PrActivity(number=13, title="Rainfall", author="rohan", state="open")],
        commitsByAuthor={"aarav": 9, "rohan": 4, "isha": 0},
    ))
    assert len(res.lines) == 5 and "1 PR merged" in res.lines[0]


def test_sandbox_bot_checks():
    from app.logic import sandbox
    bad = sandbox.review(SandboxReviewRequest(prTitle="changes", prBody="", branch="patch-1", commitMessages=["changes"]))
    assert not any(c.passed for c in bad.checks)
    good = sandbox.review(SandboxReviewRequest(prTitle="Fix typo", prBody="Fixes the install typo because new students got stuck at step 3.", branch="fix/readme-typo", commitMessages=["Fix typo in install steps"]))
    assert all(c.passed for c in good.checks)


# API surface ----------------------------------------------------------------
def test_health_and_openapi():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["mocks"] is False
    paths = client.get("/openapi.json").json()["paths"]
    for p in ["/placement", "/match/issues", "/match/applicants", "/explain", "/replay/run", "/explain-back/questions",
              "/explain-back/grade", "/problems/structure", "/problems/difficulty", "/teams/suggest", "/summary/weekly", "/index/repo"]:
        assert p in paths


def test_explain_with_inline_files_returns_real_references():
    files = [{"path": "src/discount.ts", "content": "export function discountAmount(a, d) {\n  if (d.kind === 'flat') return a;\n  return Math.floor(a * d.value / 100);\n}\n"}]
    r = client.post("/explain", json={"repo": "x/y", "question": "What does discountAmount do?", "path": "src/discount.ts", "startLine": 3, "files": files})
    body = r.json()
    assert r.status_code == 200 and body["references"] and body["references"][0]["path"] == "src/discount.ts"


def test_index_repo_skips_lockfiles_and_chunks_code():
    files = [
        {"path": "package-lock.json", "content": "{}"},
        {"path": "node_modules/x/index.js", "content": "x"},
        {"path": "src/a.ts", "content": "export function a() {\n  return 1;\n}\n\nexport function b() {\n  return 2;\n}\n"},
    ]
    r = client.post("/index/repo", json={"repo": "x/y", "commit": "abc", "files": files})
    body = r.json()
    assert body["filesIndexed"] == 1 and body["filesSkipped"] == 2 and body["chunks"] >= 2 and body["folderSummaries"] >= 1
