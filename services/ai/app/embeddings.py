"""Sentence embeddings with bge-small (sentence-transformers), loaded lazily.

If sentence-transformers isn't installed (local dev without requirements-ml.txt),
`available()` is False and callers fall back to keyword similarity.
"""

from __future__ import annotations

import logging
import math
import re
from collections import Counter
from functools import lru_cache
from typing import Any

from .config import settings

log = logging.getLogger("ai.embeddings")


@lru_cache(maxsize=1)
def _model() -> Any:
    try:
        from sentence_transformers import SentenceTransformer
    except ImportError:
        return None
    try:
        return SentenceTransformer(settings.embedding_model)
    except Exception as exc:  # noqa: BLE001 - e.g. no network to download weights
        log.warning("Embedding model failed to load: %s", exc)
        return None


def available() -> bool:
    try:
        import sentence_transformers  # noqa: F401
    except ImportError:
        return False
    return True


def embed(texts: list[str]) -> list[list[float]] | None:
    model = _model()
    if model is None:
        return None
    vectors = model.encode(texts, normalize_embeddings=True, batch_size=32, show_progress_bar=False)
    return [v.tolist() for v in vectors]


_TOKEN = re.compile(r"[a-zA-Z_][a-zA-Z0-9_]+")


def _tokens(text: str) -> Counter[str]:
    words: list[str] = []
    for raw in _TOKEN.findall(text):
        # split camelCase and snake_case so "discountAmount" matches "discount amount"
        for part in re.sub(r"([a-z])([A-Z])", r"\1 \2", raw).replace("_", " ").split():
            if len(part) > 2:
                words.append(part.lower())
    return Counter(words)


def keyword_similarity(a: str, b: str) -> float:
    """Cosine similarity over word counts; the no-ML fallback for embeddings."""
    ta, tb = _tokens(a), _tokens(b)
    if not ta or not tb:
        return 0.0
    dot = sum(ta[w] * tb[w] for w in ta.keys() & tb.keys())
    norm = math.sqrt(sum(v * v for v in ta.values())) * math.sqrt(sum(v * v for v in tb.values()))
    return dot / norm if norm else 0.0


def similarity(a: str, b: str) -> float:
    vectors = embed([a, b]) if available() else None
    if vectors:
        return max(0.0, float(sum(x * y for x, y in zip(vectors[0], vectors[1]))))
    return keyword_similarity(a, b)
