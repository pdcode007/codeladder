"""F7 repo explainer: question + selected lines + open file -> answer with path:line references."""

from __future__ import annotations

import re

from pydantic import BaseModel

from .. import db, embeddings, llm
from ..schemas import CodeReference, ExplainRequest, ExplainResponse
from .indexing import chunk_file
from ..schemas import IndexFile

REF = re.compile(r"\(?([\w./-]+\.\w+|[\w-]+/):(\d+)(?:-(\d+))?\)?")


class _Answer(BaseModel):
    answer: str


def _candidate_chunks(req: ExplainRequest) -> list[dict]:
    query = req.question + (f" {req.path}" if req.path else "")
    rows: list[dict] = []
    if db.engine() is not None:
        vec = embeddings.embed([query])
        rows = db.similar_chunks(req.repo, vec[0] if vec else None, limit=8 if vec else 400)
        if req.path:
            rows = db.chunks_for_path(req.repo, req.path) + rows
    if not rows and req.files:
        rows = [c for f in req.files for c in chunk_file(IndexFile(path=f.path, content=f.content))]
    if not rows:
        return []
    # Rank: selected file/lines first, then keyword similarity (or keep pgvector order).
    def score(r: dict) -> float:
        s = embeddings.keyword_similarity(query, f"{r['path']} {r['content']}")
        if req.path and (r["path"] == req.path or r["path"].startswith(req.path.rstrip("/") + "/")):
            s += 1.0
        if req.startLine and r["path"] == req.path and r["startLine"] <= req.startLine <= max(r["endLine"], r["startLine"]):
            s += 2.0
        if r.get("kind") == "folder_summary" and req.path and r["path"] == req.path.rstrip("/"):
            s += 1.5
        return s

    seen: set[tuple[str, int]] = set()
    unique = []
    for r in sorted(rows, key=score, reverse=True):
        k = (r["path"], r["startLine"])
        if k not in seen:
            seen.add(k)
            unique.append(r)
    return unique[:8]


def _numbered(r: dict) -> str:
    if r.get("kind") == "folder_summary":
        return f"### Folder {r['path']}/ (summary)\n{r['content']}"
    lines = r["content"].splitlines()
    body = "\n".join(f"{r['startLine'] + i:>4} | {l}" for i, l in enumerate(lines))
    return f"### {r['path']} (lines {r['startLine']}-{r['endLine']})\n{body}"


def _references(answer: str, chunks: list[dict]) -> list[CodeReference]:
    known = {c["path"] for c in chunks}
    refs: list[CodeReference] = []
    for m in REF.finditer(answer):
        path = m.group(1).rstrip("/")
        if path in known or any(k.startswith(path + "/") for k in known):
            ref = CodeReference(path=path, line=int(m.group(2)), endLine=int(m.group(3)) if m.group(3) else None)
            if ref not in refs:
                refs.append(ref)
    return refs


def explain(req: ExplainRequest) -> ExplainResponse:
    chunks = _candidate_chunks(req)
    if not chunks:
        return ExplainResponse(
            answer=f"I couldn't find indexed code for {req.repo}. Ask an admin to index it from /admin.",
            references=[],
            cached=False,
            source="extractive",
        )

    selection = ""
    if req.path:
        selection = f"The student has {req.path} open"
        if req.startLine:
            selection += f" and selected line {req.startLine}" + (f"-{req.endLine}" if req.endLine and req.endLine != req.startLine else "")
        selection += "."
    context = "\n\n".join(_numbered(c) for c in chunks)
    result, source = llm.generate(
        "explain",
        _Answer,
        max_tokens=1500,
        cache_input={"repo": req.repo, "q": req.question.strip().lower(), "path": req.path, "l": req.startLine, "e": req.endLine},
        question=req.question,
        selection=selection or "No file is selected.",
        context=context,
    )
    if result:
        refs = _references(result.answer, chunks)
        return ExplainResponse(answer=result.answer, references=refs, cached=source != "llm", source=source or "llm")

    # Extractive fallback: point at the most relevant code with real references.
    top = [c for c in chunks if c.get("kind") != "folder_summary"][:3]
    folder = next((c for c in chunks if c.get("kind") == "folder_summary"), None)
    parts = []
    if folder and req.path and folder["path"] == req.path.rstrip("/"):
        parts.append(f"{folder['path']}/: {folder['content']}")
    for c in top:
        first = next((l.strip() for l in c["content"].splitlines() if l.strip()), "")
        parts.append(f"{c['path']}:{c['startLine']} starts with `{first[:80]}`")
    answer = "The most relevant code for your question: " + "; ".join(parts) + ". (No LLM configured — showing the closest matches.)"
    refs = [CodeReference(path=c["path"], line=c["startLine"], endLine=c["endLine"]) for c in top]
    return ExplainResponse(answer=answer, references=refs, cached=False, source="extractive")
