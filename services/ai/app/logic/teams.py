"""F15 team formation (greedy) and F16 guide/mentor suggestions."""

from __future__ import annotations

from collections import Counter

from ..schemas import (
    MentorSuggestRequest,
    MentorSuggestResponse,
    RankedMentor,
    SuggestedTeam,
    TeamCandidate,
    TeamSuggestRequest,
    TeamSuggestResponse,
)
from .catalog import LEVEL_RANK, LEVEL_VALUE


def _top_level(c: TeamCandidate) -> str:
    if not c.skills:
        return "Beginner"
    return max(c.skills, key=lambda s: LEVEL_RANK[s.level]).level


def _coverage(members: list[TeamCandidate], need: dict[str, float]) -> dict[str, float]:
    """Best level value per needed skill across members."""
    best: dict[str, float] = {}
    for m in members:
        for s in m.skills:
            key = s.name.lower()
            if key in need:
                best[key] = max(best.get(key, 0.0), LEVEL_VALUE[s.level])
    return best


def _gain(team: list[TeamCandidate], cand: TeamCandidate, need: dict[str, float]) -> float:
    before = _coverage(team, need)
    after = _coverage(team + [cand], need)
    return sum(need[k] * (after.get(k, 0.0) - before.get(k, 0.0)) for k in need)


def _style_conflicts(a: TeamCandidate, b: TeamCandidate) -> list[str]:
    flags = []
    if {a.workStyle.communication, b.workStyle.communication} == {"async", "sync"}:
        flags.append(f"{a.name} prefers async updates, {b.name} prefers calls")
    if {a.workStyle.hours, b.workStyle.hours} == {"mornings", "evenings"}:
        flags.append(f"{a.name} works mornings, {b.name} works evenings")
    return flags


def suggest_teams(req: TeamSuggestRequest) -> TeamSuggestResponse:
    need = {s.name.lower(): s.weight for s in req.problemSkills}
    names = {s.name.lower(): s.name for s in req.problemSkills}
    pool = list(req.candidates)
    teams: list[SuggestedTeam] = []

    while len(teams) < req.maxTeams and len(pool) >= 3:
        team: list[TeamCandidate] = []
        while len(team) < req.teamSize and pool:
            levels = Counter(_top_level(m) for m in team)
            avg_hours = sum(m.hoursPerWeek for m in team) / len(team) if team else None

            def key(c: TeamCandidate) -> tuple[float, float, float, float]:
                gain = _gain(team, c, need)
                lvl = _top_level(c)
                # level balance: don't stack Strong students; reward a missing level
                balance = -2.0 if lvl == "Strong" and levels["Strong"] >= 1 else (0.5 if levels[lvl] == 0 else 0.0)
                hours = -abs(c.hoursPerWeek - avg_hours) / 10 if avg_hours is not None else 0.0
                style = -len([f for m in team for f in _style_conflicts(m, c)])
                return (round(gain, 3) + balance * 0.1, balance, hours, style)

            best = max(pool, key=key)
            if team and _gain(team, best, need) <= 0 and len(team) >= 3:
                break
            team.append(best)
            pool.remove(best)

        if len(team) < 3:
            pool.extend(team)
            break

        cov = _coverage(team, need)
        total = sum(need.values()) or 1.0
        flags = [f for i, a in enumerate(team) for b in team[i + 1 :] for f in _style_conflicts(a, b)]
        mix = Counter(_top_level(m) for m in team)
        if mix["Strong"] == len(team):
            flags.append("Everyone is Strong — consider swapping one member for a Working student.")
        teams.append(
            SuggestedTeam(
                memberIds=[m.studentId for m in team],
                coverage=round(sum(need[k] * cov.get(k, 0.0) for k in need) / total, 3),
                missingSkills=[names[k] for k in need if k not in cov],
                levelMix=dict(mix),
                flags=flags,
            )
        )

    return TeamSuggestResponse(teams=teams, unassigned=[c.studentId for c in pool])


def suggest_mentors(req: MentorSuggestRequest) -> MentorSuggestResponse:
    need = {s.name.lower() for s in req.problemSkills}
    ranked: list[RankedMentor] = []
    for m in req.mentors:
        overlap = [d for d in m.domain if d.lower() in need]
        domain_score = len(overlap) / max(len(need), 1)
        load = m.activeTeams / m.capacity if m.capacity else 1.0
        if load >= 1.0:
            continue
        score = 0.7 * domain_score + 0.3 * (1 - load)
        reason = (
            f"Knows {', '.join(overlap[:3])}" if overlap else "No direct domain overlap"
        ) + f"; guiding {m.activeTeams} of {m.capacity} teams."
        ranked.append(RankedMentor(id=m.id, kind=m.kind, score=round(score, 3), reason=reason))
    ranked.sort(key=lambda r: r.score, reverse=True)
    return MentorSuggestResponse(
        facultyGuide=next((r for r in ranked if r.kind == "faculty"), None),
        mentor=next((r for r in ranked if r.kind == "industry"), None),
        ranked=ranked,
    )
