"""F18 weekly summary: the week's PRs, commits and check-ins -> 5 lines for the mentor."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel

from .. import llm
from ..schemas import WeeklySummaryRequest, WeeklySummaryResponse


class _Lines(BaseModel):
    lines: list[str]


def _fallback(req: WeeklySummaryRequest) -> list[str]:
    merged = [p for p in req.prs if p.state == "merged"]
    open_ = [p for p in req.prs if p.state == "open"]
    commits = sum(req.commitsByAuthor.values())
    top = sorted(req.commitsByAuthor.items(), key=lambda kv: kv[1], reverse=True)
    quiet = [a for a, n in req.commitsByAuthor.items() if n == 0]
    done = [m for m in req.milestones if m.status == "done"]
    doing = [m for m in req.milestones if m.status == "doing"]

    lines = [
        f"{len(merged)} PR{'s' if len(merged) != 1 else ''} merged, {len(open_)} open, {commits} commits this week.",
        (f"Merged: " + "; ".join(f"#{p.number} {p.title} ({p.author})" for p in merged[:2])) if merged else "Nothing merged this week.",
        (f"Most active: {top[0][0]} ({top[0][1]} commits)" + (f"; quiet: {', '.join(quiet)}." if quiet else ".")) if top else "No commit activity recorded.",
        (f"In progress: {', '.join(m.title for m in doing[:2])}." if doing else f"{len(done)} milestone(s) done; nothing in progress."),
    ]

    risk = None
    today = date.today()
    for m in req.milestones:
        if m.status != "done":
            try:
                due = datetime.fromisoformat(m.dueDate[:10]).date()
            except ValueError:
                continue
            days = (due - today).days
            if days < 0:
                risk = f"Risk: '{m.title}' is {-days} day(s) overdue."
                break
            if days <= 7 and m.status == "todo":
                risk = f"Risk: '{m.title}' is due in {days} day(s) and hasn't started."
                break
    if req.checkins:
        lines.append(risk or f"Check-in: {req.checkins[-1][:140]}")
    else:
        lines.append(risk or "No blockers reported.")
    return lines[:5]


def weekly(req: WeeklySummaryRequest) -> WeeklySummaryResponse:
    activity = "\n".join(
        [f"PR #{p.number} [{p.state}] {p.title} — {p.author}" for p in req.prs]
        + [f"Commits by {a}: {n}" for a, n in req.commitsByAuthor.items()]
        + [f"Check-in: {c}" for c in req.checkins]
        + [f"Milestone [{m.status}] {m.title} (due {m.dueDate})" for m in req.milestones]
    )
    result, _ = llm.generate(
        "weekly-summary", _Lines, max_tokens=1200, team=req.teamName, week_of=req.weekOf, activity=activity or "(no activity)"
    )
    if result and len(result.lines) >= 5:
        return WeeklySummaryResponse(lines=result.lines[:5])
    return WeeklySummaryResponse(lines=_fallback(req))
