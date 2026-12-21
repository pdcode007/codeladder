"""F6 live-issue ranking and F12 applicant ranking — the formulas from the build plan."""

from __future__ import annotations

from .. import embeddings
from ..schemas import (
    MatchApplicantsRequest,
    MatchApplicantsResponse,
    MatchIssuesRequest,
    MatchIssuesResponse,
    RankedApplicant,
    RankedIssue,
    SkillLevel,
)
from .catalog import LEVEL_RANK, LEVEL_VALUE

_DIFFICULTY_RANK = {"Easy": 1, "Medium": 2, "Hard": 3}


def _skill_map(skills: list[SkillLevel]) -> dict[str, SkillLevel]:
    return {s.name.lower(): s for s in skills}


def rank_issues(req: MatchIssuesRequest) -> MatchIssuesResponse:
    """score = 0.5 × skill fit + 0.3 × closes a gap + 0.2 × repo responsiveness."""
    have = _skill_map(req.student.skills)
    gaps = {g.lower(): g for g in req.student.gaps}
    ranked: list[RankedIssue] = []

    for issue in req.issues:
        needed = [s for s in issue.skills if s] or [issue.language]
        fits = []
        for name in needed:
            s = have.get(name.lower())
            if s:
                fits.append(min(1.0, LEVEL_VALUE[s.level] + (0.1 if s.verified else 0.0)))
            else:
                fits.append(0.0)
        skill_fit = sum(fits) / len(fits) if fits else 0.0
        gap = next((gaps[n.lower()] for n in needed if n.lower() in gaps), None)
        closes_gap = 1.0 if gap else 0.0
        responsiveness = min(issue.recentMerges / 20.0, 1.0)
        score = 0.5 * skill_fit + 0.3 * closes_gap + 0.2 * responsiveness

        bucket = "fast" if responsiveness >= 0.6 else "steady" if responsiveness >= 0.25 else "slow"
        strong = [n for n, f in zip(needed, fits) if f >= 0.8]
        if gap and strong:
            reason = f"Uses your {strong[0]} and closes your {gap} gap."
        elif gap:
            reason = f"Closes your {gap} gap with a small, scoped change."
        elif strong:
            reason = f"Matches your verified {', '.join(strong[:2])}" + ("; maintainers merge quickly." if bucket == "fast" else ".")
        elif skill_fit > 0:
            reason = f"Builds on {', '.join(n for n, f in zip(needed, fits) if f > 0)}."
        else:
            reason = f"New area for you ({', '.join(needed[:2])}) — a stretch goal."

        ranked.append(
            RankedIssue(
                id=issue.id,
                score=round(score, 4),
                matchPercent=round(score * 100),
                reason=reason,
                closesGap=gap,
                repoResponsiveness=bucket,
                breakdown={"skillFit": round(skill_fit, 3), "closesGap": closes_gap, "responsiveness": round(responsiveness, 3)},
            )
        )

    ranked.sort(key=lambda r: r.score, reverse=True)
    return MatchIssuesResponse(ranked=ranked)


def rank_applicants(req: MatchApplicantsRequest) -> MatchApplicantsResponse:
    """score = 0.4 × skill coverage (verified count double) + 0.25 × embedding similarity
    + 0.2 × difficulty fit + 0.15 × past ratings."""
    problem_text = f"{req.problem.title}. {req.problem.summary} Skills: {', '.join(s.name for s in req.problem.skills)}"
    total_weight = sum(s.weight for s in req.problem.skills) or 1.0
    ranked: list[RankedApplicant] = []

    for app in req.applicants:
        have = _skill_map(app.skills)
        covered = 0.0
        hits: list[str] = []
        missing: list[str] = []
        for need in req.problem.skills:
            s = have.get(need.name.lower())
            if s:
                covered += need.weight * LEVEL_VALUE[s.level] * (2.0 if s.verified else 1.0)
                hits.append(need.name)
            else:
                missing.append(need.name)
        coverage = min(covered / (2.0 * total_weight), 1.0)

        similarity = embeddings.similarity(problem_text, app.proposal)

        ranks = [LEVEL_RANK[s.level] for s in app.skills if s.name in hits] or [1]
        avg_level = sum(ranks) / len(ranks)
        difficulty_fit = max(0.0, 1.0 - abs(avg_level - _DIFFICULTY_RANK[req.problem.difficulty]) / 2.0)

        ratings = (app.pastRating - 1.0) / 4.0 if app.pastRating is not None else 0.5

        score = 0.4 * coverage + 0.25 * similarity + 0.2 * difficulty_fit + 0.15 * ratings
        verified = [s.name for s in app.skills if s.verified and s.name in hits]

        reasons: list[str] = []
        if verified:
            reasons.append(f"Verified in {', '.join(verified[:3])}" + (f" (+{len(verified) - 3} more)" if len(verified) > 3 else ""))
        if missing:
            reasons.append(f"Missing {', '.join(missing[:2])}")
        if app.pastRating is not None:
            reasons.append(f"Past company rating {app.pastRating:.1f}★")
        reasons.append("Proposal closely matches the brief" if similarity >= 0.35 else "Proposal is light on specifics")

        ranked.append(
            RankedApplicant(
                applicationId=app.applicationId,
                studentId=app.studentId,
                score=round(score, 4),
                matchScore=round(score * 100),
                reasons=reasons,
                verifiedSkills=verified,
                breakdown={
                    "coverage": round(coverage, 3),
                    "similarity": round(similarity, 3),
                    "difficultyFit": round(difficulty_fit, 3),
                    "ratings": round(ratings, 3),
                },
            )
        )

    ranked.sort(key=lambda r: r.score, reverse=True)
    return MatchApplicantsResponse(ranked=ranked)
