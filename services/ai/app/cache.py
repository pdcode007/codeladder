"""AI response cache (H2): Redis when available, otherwise JSON files on disk."""

from __future__ import annotations

import hashlib
import json
import logging
from typing import Any

from .config import settings

log = logging.getLogger("ai.cache")

_redis: Any = None
_redis_checked = False


def _get_redis() -> Any:
    global _redis, _redis_checked
    if _redis_checked:
        return _redis
    _redis_checked = True
    if not settings.redis_url:
        return None
    try:
        import redis

        client = redis.Redis.from_url(settings.redis_url, socket_connect_timeout=1, socket_timeout=1)
        client.ping()
        _redis = client
    except Exception as exc:  # noqa: BLE001 - any failure means "no Redis"
        log.warning("Redis unavailable, using file cache: %s", exc)
        _redis = None
    return _redis


def make_key(namespace: str, payload: Any) -> str:
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str)
    return f"{namespace}:{hashlib.sha256(raw.encode()).hexdigest()[:32]}"


def get(key: str) -> Any | None:
    client = _get_redis()
    if client is not None:
        try:
            value = client.get(f"ai-cache:{key}")
            return json.loads(value) if value else None
        except Exception:  # noqa: BLE001
            pass
    path = settings.cache_dir / f"{key.replace(':', '_')}.json"
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return None
    return None


def set(key: str, value: Any) -> None:  # noqa: A001 - mirrors cache API naming
    client = _get_redis()
    data = json.dumps(value, ensure_ascii=False)
    if client is not None:
        try:
            client.set(f"ai-cache:{key}", data, ex=60 * 60 * 24 * 30)
            return
        except Exception:  # noqa: BLE001
            pass
    try:
        settings.cache_dir.mkdir(parents=True, exist_ok=True)
        (settings.cache_dir / f"{key.replace(':', '_')}.json").write_text(data, encoding="utf-8")
    except OSError as exc:
        log.warning("Could not write cache file: %s", exc)


def redis_ok() -> bool:
    return _get_redis() is not None
