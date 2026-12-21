"""Fixed example responses (H1) returned when USE_MOCKS=true. Same shapes as the real logic."""

from __future__ import annotations

from .schemas import *  # noqa: F403

PLACEMENT = PlacementResponse(
    overallRung=1,
    totalSeconds=742,
    placements=[
        PlacementItem(group="Git & GitHub", rung=1, reason="You finished the skill check; Rung 1 lessons will fill the gaps before open source."),
        PlacementItem(group="Languages", rung=1, reason="Public code in typescript; no merged PRs yet."),
        PlacementItem(group="Web", rung=1, reason="Public code in html, css; no merged PRs yet."),
        PlacementItem(group="Backend & Data", rung=1, reason="No public code found yet for this group."),
        PlacementItem(group="DevOps & Tools", rung=1, reason="No public code found yet for this group."),
        PlacementItem(group="Engineering practice", rung=1, reason="Replay mode will build testing and debugging habits."),
    ],
)

EXPLAIN = ExplainResponse(
    answer="`discountAmount` (src/discount.ts:9) returns how many paise to take off. For percent discounts it uses `Math.floor` (src/discount.ts:13), which always rounds down — so 10% of 9999 paise becomes 999, one paisa short.",
    references=[CodeReference(path="src/discount.ts", line=9), CodeReference(path="src/discount.ts", line=13)],
    cached=True,
    source="recorded",
)

REPLAY_RUN = ReplayRunResponse(
    ran=True,
    testsPassed=6,
    testsTotal=6,
    testOutput=" ✓ tests/discount.test.ts (6)\n\n Test Files  1 passed (1)\n      Tests  6 passed (6)\n   Duration  412ms",
    yourDiff="diff --git a/src/discount.ts b/src/discount.ts\n--- a/src/discount.ts\n+++ b/src/discount.ts\n@@ -12,3 +12,3 @@\n   }\n-  return Math.floor((subtotal * discount.value) / 100);\n+  return Math.round((subtotal * Math.min(discount.value, 100)) / 100);\n }\n",
    similarity=0.78,
    score=88.2,
    breakdown={"tests": 60.0, "similarity": 19.5, "hints": 10.0},
    explanation="You fixed the rounding exactly like the maintainer. They clamped negative percents too (Math.max(…, 0)) and added two tests; you capped at 100 inline. Both pass the same tests.",
)

QUESTIONS = ExplainBackQuestionsResponse(
    questions=[
        ExplainBackQuestion(id="q1", kind="why", text="Why does Math.round give the right answer for 10% of 9999 paise when Math.floor didn't?", rubric=RubricItem(keywords=["999.9", "round", "nearest", "floor", "down"], expected="Says floor truncates 999.9 to 999 while round goes to 1000.", hint="10% of 9999 is 999.9. What does floor do to .9?")),
        ExplainBackQuestion(id="q2", kind="what_if", text="What would happen if someone passed a percent discount of 150 and you hadn't added the clamp?", rubric=RubricItem(keywords=["negative", "more than", "subtotal", "150", "exceed"], expected="The discount would exceed the subtotal and the total would go negative (or be clamped to 0 by applyDiscount).", hint="150% of the subtotal is bigger than the subtotal itself.")),
        ExplainBackQuestion(id="q3", kind="what_breaks", text="If amounts were stored in rupees as floats instead of integer paise, what could break in this function?", rubric=RubricItem(keywords=["float", "precision", "0.1", "rounding error", "decimal"], expected="Floating-point errors would make totals drift by fractions of a paisa.", hint="Try 0.1 + 0.2 in a JS console.")),
    ]
)

GRADE_PASS = ExplainBackGradeResponse(
    passed=True,
    grades=[
        ExplainBackGrade(questionId="q1", good=True, feedback="Clear — you named the .9 being truncated."),
        ExplainBackGrade(questionId="q2", good=True, feedback="Right: the discount would exceed the subtotal."),
        ExplainBackGrade(questionId="q3", good=False, feedback="Close, but say what float error actually does to a total."),
    ],
    hint=None,
)

PROBLEM_CARD = StructureProblemResponse(
    minRung=3,
    card=ProblemCard(
        title="Webhook retries with exponential backoff",
        summary="Add retries with exponential backoff and jitter to the webhook sender, cap at 5 attempts, and record failed deliveries.",
        deliverables=["Retry logic with backoff + jitter", "Dead-letter list in Redis", "Unit tests", "README section"],
        skills=[WeightedSkill(name="Node.js", weight=0.9), WeightedSkill(name="Redis", weight=0.7), WeightedSkill(name="Unit testing", weight=0.6)],
        dataAvailable="Staging repo with the current sender and a fake merchant server.",
        timeline="10 days",
        difficulty="Medium",
        difficultyReason="Medium: 3 skills, 1 uncommon (Redis), 4 deliverables, ~1 week.",
    ),
)

DIFFICULTY = DifficultyResponse(difficulty="Medium", reason="Medium: 3 skills, 1 uncommon (Redis), 4 deliverables, ~1 week.", points=2)

WEEKLY = WeeklySummaryResponse(
    lines=[
        "6 PRs merged, 2 open; FastAPI endpoints are done and signed off.",
        "Aarav's yield chart PR (#12) is in review — filters work, legend needs contrast fix.",
        "Rohan added a rainfall join query; response time dropped from 900 ms to 140 ms.",
        "Isha flagged that the red/green palette fails for colour-blind users; fix planned.",
        "Risk: deploy milestone is 18 days out and nobody has picked it up yet.",
    ]
)

SANDBOX = SandboxReviewResponse(
    checks=[
        BotCheck(label="Branch name", passed=True, note="`fix/typo-in-readme` says what the branch is for."),
        BotCheck(label="Commit message", passed=True, note="Clear, short and in the imperative mood."),
        BotCheck(label="PR description", passed=False, note="Add one line on *why* — who does this help?"),
    ],
    comment="Nice work! 🎉 Your branch name and commit message are exactly what maintainers like to see. Add one sentence on why this change helps and you're ready for Rung 2.",
)
