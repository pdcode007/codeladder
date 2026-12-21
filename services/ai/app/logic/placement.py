"""F3 placement: onboarding answers + skill-check results + GitHub signals -> rung per skill group.

Simple, explainable rules first (Phase 4.2). Rungs:
  1 = Git basics, 2 = open source, 3 = company micro-tasks, 4 = industry projects.
Placement never puts anyone above Rung 2: Rungs 3-4 need company-verified work.
"""

from __future__ import annotations

from ..schemas import PlacementItem, PlacementRequest, PlacementResponse

_GROUP_LANGS = {
    "Languages": {"typescript", "javascript", "python", "java", "go", "c++", "c", "rust", "kotlin"},
    "Web": {"html", "css", "typescript", "javascript", "vue", "svelte", "mdx"},
    "Backend & Data": {"python", "go", "java", "sql", "plpgsql"},
    "DevOps & Tools": {"dockerfile", "shell", "hcl", "yaml", "makefile"},
}


def place(req: PlacementRequest) -> PlacementResponse:
    steps = {s.id: s for s in req.steps}
    all_done = bool(req.steps) and all(s.done for s in req.steps)
    total = sum(s.seconds or 0 for s in req.steps)
    fast = all_done and total <= req.timeLimitSeconds
    merged = req.github.mergedPrsElsewhere
    langs = {k.lower() for k, v in req.github.languages.items() if v > 0}

    items: list[PlacementItem] = []

    # Git & GitHub drives the ladder.
    if merged >= 1 and all_done:
        git_rung, why = 2, f"{merged} merged PR(s) on other repos and you finished every skill-check step."
    elif merged >= 1:
        git_rung, why = 2, f"{merged} merged PR(s) on other repos — you already know the open-source flow."
    elif all_done:
        git_rung, why = 1, (
            "You finished the skill check" + (" quickly" if fast else "") + "; Rung 1 lessons will fill the gaps before open source."
        )
    else:
        missing = [s.id for s in req.steps if not s.done] or ["fork", "branch", "pr"]
        git_rung, why = 1, f"Start with Rung 1 lessons — the check stopped at: {', '.join(missing)}."
    if req.answers.newToGit and merged == 0:
        why += " You said you're new to Git, so we'll go step by step."
    items.append(PlacementItem(group="Git & GitHub", rung=git_rung, reason=why))

    for group, group_langs in _GROUP_LANGS.items():
        hits = sorted(langs & group_langs)
        if hits and merged >= 1:
            items.append(PlacementItem(group=group, rung=2, reason=f"Public code in {', '.join(hits)} plus merged PRs."))
        elif hits:
            items.append(PlacementItem(group=group, rung=1, reason=f"Public code in {', '.join(hits)}; no merged PRs yet."))
        else:
            items.append(PlacementItem(group=group, rung=1, reason="No public code found yet for this group."))

    practice_rung = 2 if merged >= 2 or (merged >= 1 and steps.get("pr") and steps["pr"].done) else 1
    items.append(
        PlacementItem(
            group="Engineering practice",
            rung=practice_rung,
            reason="Merged PRs show you can test and explain changes." if practice_rung == 2 else "Replay mode will build testing and debugging habits.",
        )
    )

    return PlacementResponse(overallRung=git_rung, placements=items, totalSeconds=total)
