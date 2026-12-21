"""F11 problem structuring and F14 difficulty estimation."""

from __future__ import annotations

import re

from pydantic import BaseModel

from .. import llm
from ..schemas import (
    DifficultyRequest,
    DifficultyResponse,
    ProblemCard,
    StructureProblemRequest,
    StructureProblemResponse,
    TagIssueRequest,
    TagIssueResponse,
    WeightedSkill,
)
from .catalog import DEFAULT_RARITY, LANGUAGE_TO_SKILL, match_skills


def min_rung_for(kind: str) -> int:
    """Micro-task = Rung 3, project = Rung 4."""
    return 4 if kind == "project" else 3


def _weeks(timeline: str) -> float:
    m = re.search(r"(\d+(?:\.\d+)?)\s*(day|week|month)", timeline.lower())
    if not m:
        return 2.0
    n, unit = float(m.group(1)), m.group(2)
    return n / 7 if unit == "day" else n * 4.3 if unit == "month" else n


def estimate_difficulty(req: DifficultyRequest) -> DifficultyResponse:
    """Rubric: number of skills, rarity of skills, scope (deliverables + type), timeline pressure."""
    rarity = {**DEFAULT_RARITY, **req.skillRarity}
    n = len(req.skills)
    rare = [s.name for s in req.skills if rarity.get(s.name, 0.3) <= 0.15 and s.weight >= 0.3]
    weeks = _weeks(req.timeline)
    scope = len(req.deliverables) + (2 if req.type == "project" else 0)

    points = 0.0
    points += 0 if n <= 3 else 1 if n <= 5 else 2
    points += min(len(rare), 2)
    points += 0 if scope <= 3 else 1 if scope <= 5 else 2
    points += 1 if req.type == "micro_task" and weeks < 1 else 0

    level = "Easy" if points <= 1 else "Medium" if points <= 3 else "Hard"
    bits = [f"{n} skill{'s' if n != 1 else ''}"]
    if rare:
        bits.append(f"{len(rare)} uncommon ({', '.join(rare[:2])})")
    bits.append(f"{len(req.deliverables)} deliverable{'s' if len(req.deliverables) != 1 else ''}")
    bits.append(f"~{weeks:.0f} week{'s' if round(weeks) != 1 else ''}" if weeks >= 1 else f"{weeks * 7:.0f} days")
    return DifficultyResponse(difficulty=level, reason=f"{level}: " + ", ".join(bits) + ".", points=points)


class _Card(BaseModel):
    title: str
    summary: str
    deliverables: list[str]
    skills: list[WeightedSkill]
    dataAvailable: str
    timeline: str


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+|,\s*(?=(?:need|want|and|also|maybe|pls|please)\b)", text.strip())
    return [p.strip(" .,-") for p in parts if p and len(p.strip()) > 3]


def _heuristic_card(raw: str, known: list[str], kind: str) -> _Card:
    sentences = _sentences(raw)
    first = sentences[0] if sentences else raw[:80]
    title = re.sub(r"^(our|we|the|i)\s+", "", first, flags=re.I)
    title = title[:1].upper() + title[1:]
    title = (title[:70].rsplit(" ", 1)[0] + "…") if len(title) > 72 else title
    found = match_skills(raw, known or None) or ["Debugging"]
    skills = [WeightedSkill(name=s, weight=round(max(0.3, 0.9 - i * 0.15), 2)) for i, s in enumerate(found[:6])]
    deliverables = [
        s[:1].upper() + s[1:]
        for s in sentences
        if re.search(r"\b(need|want|add|build|fix|make|tests?|log|retr|support|dashboard|endpoint)\w*", s, re.I)
    ][:5] or ["Working change merged into the company repo", "Tests for the new behaviour", "Short README section"]
    if not any("test" in d.lower() for d in deliverables):
        deliverables.append("Tests for the new behaviour")
    tl = re.search(r"\d+\s*(?:days?|weeks?|months?)", raw, re.I)
    data = re.search(r"(?:we have|data in|using)\s+([^.]+)", raw, re.I)
    summary = " ".join(s[:1].upper() + s[1:] + "." for s in sentences[:3])
    return _Card(
        title=title,
        summary=summary,
        deliverables=deliverables,
        skills=skills,
        dataAvailable=data.group(1).strip().capitalize() if data else "Read access to a staging repo; ask the company for sample data.",
        timeline=tl.group(0) if tl else ("6 weeks" if kind == "project" else "2 weeks"),
    )


class PdfNeedsLlm(Exception):
    """A PDF-only brief can't be read without an LLM."""


def structure(req: StructureProblemRequest) -> StructureProblemResponse:
    known = req.knownSkills
    raw = req.rawText.strip() or "(see the attached PDF)"
    result, _ = llm.generate(
        "problem-structure",
        _Card,
        max_tokens=3000,
        pdf_base64=req.pdfBase64,
        raw_text=raw,
        type="team project (4-8 weeks)" if req.type == "project" else "micro-task (1-2 weeks, one student)",
        known_skills=", ".join(known) if known else "(any)",
    )
    if result is None and not req.rawText.strip():
        raise PdfNeedsLlm("Reading a PDF needs an LLM (set LLM_API_KEY). Paste the text instead.")
    card = result or _heuristic_card(req.rawText, known, req.type)
    diff = estimate_difficulty(
        DifficultyRequest(skills=card.skills, deliverables=card.deliverables, timeline=card.timeline, type=req.type)
    )
    return StructureProblemResponse(
        card=ProblemCard(**card.model_dump(), difficulty=diff.difficulty, difficultyReason=diff.reason),
        minRung=min_rung_for(req.type),
    )


class _Tags(BaseModel):
    skills: list[str]


def tag_issue(req: TagIssueRequest) -> TagIssueResponse:
    """Repo language + skills extracted from the issue text."""
    skills: list[str] = []
    lang = LANGUAGE_TO_SKILL.get(req.repoLanguage.lower())
    if lang:
        skills.append(lang)
    result, _ = llm.generate(
        "issue-tags",
        _Tags,
        max_tokens=500,
        title=req.title,
        body=req.body[:4000],
        known_skills=", ".join(req.knownSkills) if req.knownSkills else "(any)",
    )
    extracted = result.skills if result else match_skills(f"{req.title} {req.body}", req.knownSkills or None)
    for s in extracted:
        if s not in skills and (not req.knownSkills or s in req.knownSkills):
            skills.append(s)
    return TagIssueResponse(skills=skills[:5])
