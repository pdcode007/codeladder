"""Database access with SQLAlchemy (same Postgres the web app's Prisma schema owns).

Prisma owns migrations; this module only reads/writes existing tables.
"""

from __future__ import annotations

import logging
from functools import lru_cache
from typing import Any

from sqlalchemy import Engine, create_engine, text

from .config import settings

log = logging.getLogger("ai.db")


@lru_cache(maxsize=1)
def engine() -> Engine | None:
    if not settings.database_url:
        return None
    url = settings.database_url
    # Prisma-style URLs use postgresql://; SQLAlchemy needs the psycopg driver name.
    if url.startswith("postgresql://") or url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url.split("://", 1)[1]
    url = url.split("?schema=")[0]
    return create_engine(url, pool_pre_ping=True, pool_size=5)


def ok() -> bool:
    eng = engine()
    if eng is None:
        return False
    try:
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:  # noqa: BLE001
        log.warning("Database not reachable: %s", exc)
        return False


def save_chunks(repo: str, commit: str, rows: list[dict[str, Any]]) -> bool:
    """Replace a repo's chunks at a commit. Each row: path, startLine, endLine, content, kind, embedding|None."""
    eng = engine()
    if eng is None:
        return False
    try:
        with eng.begin() as conn:
            conn.execute(text('DELETE FROM "CodeChunk" WHERE repo = :repo'), {"repo": repo})
            for row in rows:
                emb = row.get("embedding")
                conn.execute(
                    text(
                        'INSERT INTO "CodeChunk" (id, repo, "commit", path, "startLine", "endLine", content, kind, embedding) '
                        "VALUES (gen_random_uuid()::text, :repo, :commit, :path, :start, :end, :content, :kind, "
                        + ("CAST(:embedding AS vector)" if emb is not None else "NULL")
                        + ")"
                    ),
                    {
                        "repo": repo,
                        "commit": commit,
                        "path": row["path"],
                        "start": row["startLine"],
                        "end": row["endLine"],
                        "content": row["content"],
                        "kind": row.get("kind", "code"),
                        **({"embedding": "[" + ",".join(f"{x:.6f}" for x in emb) + "]"} if emb is not None else {}),
                    },
                )
        return True
    except Exception as exc:  # noqa: BLE001
        log.error("Saving chunks failed: %s", exc)
        return False


def similar_chunks(repo: str, embedding: list[float] | None, limit: int = 8) -> list[dict[str, Any]]:
    """Top-N chunks by cosine distance (pgvector). Without an embedding, returns the repo's first chunks."""
    eng = engine()
    if eng is None:
        return []
    try:
        with eng.connect() as conn:
            if embedding is not None:
                rows = conn.execute(
                    text(
                        'SELECT path, "startLine", "endLine", content, kind FROM "CodeChunk" '
                        "WHERE repo = :repo AND embedding IS NOT NULL "
                        "ORDER BY embedding <=> CAST(:emb AS vector) LIMIT :limit"
                    ),
                    {"repo": repo, "emb": "[" + ",".join(f"{x:.6f}" for x in embedding) + "]", "limit": limit},
                )
            else:
                rows = conn.execute(
                    text('SELECT path, "startLine", "endLine", content, kind FROM "CodeChunk" WHERE repo = :repo LIMIT 400'),
                    {"repo": repo},
                )
            return [dict(r._mapping) for r in rows]
    except Exception as exc:  # noqa: BLE001
        log.error("Chunk query failed: %s", exc)
        return []


def chunks_for_path(repo: str, path: str) -> list[dict[str, Any]]:
    eng = engine()
    if eng is None:
        return []
    try:
        with eng.connect() as conn:
            rows = conn.execute(
                text(
                    'SELECT path, "startLine", "endLine", content, kind FROM "CodeChunk" '
                    "WHERE repo = :repo AND (path = :path OR path LIKE :prefix) ORDER BY path, \"startLine\" LIMIT 60"
                ),
                {"repo": repo, "path": path, "prefix": path.rstrip("/") + "/%"},
            )
            return [dict(r._mapping) for r in rows]
    except Exception as exc:  # noqa: BLE001
        log.error("Chunk query failed: %s", exc)
        return []
