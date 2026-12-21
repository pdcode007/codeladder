"""F8 Explain-back: 3 questions about the student's own diff, then grade the answers.

Pass = 2 of 3 good answers. On fail, return one hint (the caller allows one retry).
"""

from __future__ import annotations

import difflib
import re

from pydantic import BaseModel

from .. import llm
from ..schemas import (
    ExplainBackGrade,
    ExplainBackGradeRequest,
    ExplainBackGradeResponse,
    ExplainBackQuestion,
    ExplainBackQuestionsRequest,
    ExplainBackQuestionsResponse,
    RubricItem,
)


class _Questions(BaseModel):
    questions: list[ExplainBackQuestion]


class _Grades(BaseModel):
    grades: list[ExplainBackGrade]


_IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_.]{2,}")
_STOP = {"const", "return", "function", "import", "export", "from", "let", "var", "def", "self", "true", "false", "null", "none", "expect", "toBe"}


def _diff_facts(diff: str) -> tuple[list[str], list[str], str | None, str | None]:
    added = [l[1:].strip() for l in diff.splitlines() if l.startswith("+") and not l.startswith("+++") and l[1:].strip()]
    removed = [l[1:].strip() for l in diff.splitlines() if l.startswith("-") and not l.startswith("---") and l[1:].strip()]
    files = re.findall(r"^\+\+\+ b/(.+)$", diff, flags=re.M)
    func = None
    m = re.search(r"@@.*@@\s*(?:export\s+)?(?:async\s+)?(?:function|def)\s+(\w+)", diff)
    if m:
        func = m.group(1)
    return added, removed, func, files[0] if files else None


def _keywords(lines: list[str]) -> list[str]:
    words: list[str] = []
    for line in lines:
        for w in _IDENT.findall(line):
            for part in w.split("."):
                if part.lower() not in _STOP and len(part) > 2 and part not in words:
                    words.append(part)
    return words[:8]


def fallback_questions(diff: str) -> list[ExplainBackQuestion]:
    added, removed, func, path = _diff_facts(diff)
    where = f"`{func}`" if func else (f"`{path}`" if path else "this code")
    first_add = added[0] if added else "your new line"
    first_removed = removed[0] if removed else None
    add_kw, rem_kw = _keywords(added), _keywords(removed)
    return [
        ExplainBackQuestion(
            id="q1",
            kind="why",
            text=f"Why did you change {where}" + (f" from `{first_removed}`" if first_removed else "") + f" to `{first_add}`?",
            rubric=RubricItem(
                keywords=add_kw + rem_kw,
                expected="Names the bug the old code caused and how the new line fixes it.",
                hint=f"Compare what `{first_removed or first_add}` does with your new version for one concrete input.",
            ),
        ),
        ExplainBackQuestion(
            id="q2",
            kind="what_if",
            text=f"What would happen if {where} got an unusual input — empty, zero, negative or very large — after your change?",
            rubric=RubricItem(
                keywords=["empty", "zero", "negative", "large", "edge", "null", "undefined", "none", "max", "min"] + add_kw[:3],
                expected="Walks through at least one edge case and says what the code returns.",
                hint="Pick one specific edge-case value and trace it line by line through your change.",
            ),
        ),
        ExplainBackQuestion(
            id="q3",
            kind="what_breaks",
            text="If someone reverted your change next month, which test or user-visible behaviour would break first?",
            rubric=RubricItem(
                keywords=["test", "fail", "break", "user", "wrong", "error"] + add_kw[:3],
                expected="Names a concrete test or behaviour that depends on the fix.",
                hint="Look at the test you added or ran — what does it assert?",
            ),
        ),
    ]


def questions(req: ExplainBackQuestionsRequest) -> ExplainBackQuestionsResponse:
    result, _ = llm.generate(
        "explainback-questions",
        _Questions,
        max_tokens=3000,
        diff=req.diff,
        context=req.context or "(none)",
        skill=req.skill or "general",
    )
    if result and len(result.questions) == 3:
        return ExplainBackQuestionsResponse(questions=result.questions)
    return ExplainBackQuestionsResponse(questions=fallback_questions(req.diff))


def _heuristic_grade(q: ExplainBackQuestion, answer: str, diff: str) -> ExplainBackGrade:
    text = answer.strip()
    lower = text.lower()
    if len(text) < 40:
        return ExplainBackGrade(questionId=q.id, good=False, feedback="Too short — explain in your own words, with one concrete example.")
    copied = difflib.SequenceMatcher(None, lower, q.text.lower()).ratio()
    if copied > 0.6:
        return ExplainBackGrade(questionId=q.id, good=False, feedback="This mostly repeats the question. Say what the code actually does.")
    hits = [k for k in q.rubric.keywords if k.lower() in lower]
    diff_words = {w.lower() for w in _IDENT.findall(diff)}
    mentions_code = any(w.lower() in diff_words for w in _IDENT.findall(text))
    if hits or (mentions_code and len(text) > 80):
        return ExplainBackGrade(questionId=q.id, good=True, feedback="Clear and specific — you connected it to the actual change.")
    return ExplainBackGrade(questionId=q.id, good=False, feedback=f"Close, but vague. {q.rubric.expected}")


def grade(req: ExplainBackGradeRequest) -> ExplainBackGradeResponse:
    answers = {a.questionId: a.answer for a in req.answers}
    graded: list[ExplainBackGrade] | None = None

    qa = "\n\n".join(
        f"[{q.id}] ({q.kind}) {q.text}\nRubric: {q.rubric.expected} Key ideas: {', '.join(q.rubric.keywords)}\nAnswer: {answers.get(q.id, '').strip() or '(blank)'}"
        for q in req.questions
    )
    result, _ = llm.generate("explainback-grade", _Grades, max_tokens=2000, diff=req.diff, qa=qa)
    if result and {g.questionId for g in result.grades} == {q.id for q in req.questions}:
        graded = result.grades
        # Guard rails the LLM can't override: blank or copied answers never pass.
        for g in graded:
            q = next(x for x in req.questions if x.id == g.questionId)
            ans = answers.get(g.questionId, "").strip()
            if len(ans) < 15 or difflib.SequenceMatcher(None, ans.lower(), q.text.lower()).ratio() > 0.6:
                g.good = False
                g.feedback = "Answer is blank, too short or copies the question."
    if graded is None:
        graded = [_heuristic_grade(q, answers.get(q.id, ""), req.diff) for q in req.questions]

    good = sum(1 for g in graded if g.good)
    passed = good >= 2
    hint = None
    if not passed:
        first_bad = next(g for g in graded if not g.good)
        hint = next(q.rubric.hint for q in req.questions if q.id == first_bad.questionId)
    return ExplainBackGradeResponse(passed=passed, grades=graded, hint=hint)
