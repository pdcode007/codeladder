"""F4 sandbox bot: friendly review of a student's PR on the platform sandbox repo."""

from __future__ import annotations

import re

from pydantic import BaseModel

from .. import llm
from ..schemas import BotCheck, SandboxReviewRequest, SandboxReviewResponse

_DEFAULT_BRANCH = re.compile(r"^(patch-\d+|main|master|dev|test|update|changes?)$", re.I)
_GOOD_BRANCH = re.compile(r"^[a-z0-9]+([/-][a-z0-9.]+)+$")
_VAGUE_MSG = re.compile(r"^(update|changes?|fix|wip|stuff|commit|edit|asdf|test)\.?$", re.I)


def checks_for(req: SandboxReviewRequest) -> list[BotCheck]:
    branch_ok = bool(_GOOD_BRANCH.match(req.branch)) and not _DEFAULT_BRANCH.match(req.branch)
    msgs = [m.strip().splitlines()[0] for m in req.commitMessages if m.strip()]
    bad_msgs = [m for m in msgs if _VAGUE_MSG.match(m) or len(m) < 8 or len(m) > 72]
    body = req.prBody.strip()
    desc_ok = len(body) >= 30 and bool(re.search(r"\b(because|so that|why|fixes|closes|to help|this helps)\b", body, re.I))

    return [
        BotCheck(
            label="Branch name",
            passed=branch_ok,
            note=f"`{req.branch}` says what the branch is for." if branch_ok else f"`{req.branch}` doesn't say what the branch is for. Try something like `fix/readme-typo`.",
        ),
        BotCheck(
            label="Commit message",
            passed=bool(msgs) and not bad_msgs,
            note="Clear, short and in the imperative mood." if msgs and not bad_msgs else (
                f"\"{bad_msgs[0]}\" doesn't tell reviewers what changed. Say what you fixed, in under 72 characters." if bad_msgs else "No commits found."
            ),
        ),
        BotCheck(
            label="PR description",
            passed=desc_ok,
            note="Explains what changed and why." if desc_ok else (
                "The description is empty. Add what changed and why." if not body else "Add one line on *why* — who does this help?"
            ),
        ),
    ]


class _Comment(BaseModel):
    comment: str


def review(req: SandboxReviewRequest) -> SandboxReviewResponse:
    checks = checks_for(req)
    summary = "\n".join(f"- {c.label}: {'pass' if c.passed else 'needs work'} — {c.note}" for c in checks)
    result, _ = llm.generate(
        "sandbox-review",
        _Comment,
        max_tokens=800,
        name=req.authorName or "there",
        pr_title=req.prTitle,
        checks=summary,
    )
    if result:
        comment = result.comment
    else:
        passed = sum(c.passed for c in checks)
        greeting = f"Hi {req.authorName}!" if req.authorName else "Hi!"
        if passed == 3:
            comment = f"{greeting} 🎉 This PR looks like a pro's: clear branch name, a good commit message and a description that says why. You're ready for Rung 2."
        else:
            todo = ", ".join(c.label.lower() for c in checks if not c.passed)
            comment = f"{greeting} Nice work opening a PR — that's the hardest part. 🙌 A couple of quick tweaks ({todo}) will make it reviewer-ready; see the checks below."
    return SandboxReviewResponse(checks=checks, comment=comment)
