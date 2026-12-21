"""One way to ask an LLM for structured JSON.

Order of attempts for every call:
  1. AI response cache (H2)          -> same input, same saved answer
  2. Recorded demo answers (H2)      -> services/ai/recorded/<prompt>.json, works offline
  3. Claude via the Anthropic SDK    -> when LLM_API_KEY is set
  4. Ollama                          -> when OLLAMA_URL is set (local fallback)
  5. None                            -> the caller uses its deterministic fallback

Prompts come from /prompts/*.md (H11).
"""

from __future__ import annotations

import copy
import json
import logging
import threading
from functools import lru_cache
from typing import Any, Literal, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from . import cache
from .config import settings
from .prompts import load as load_prompt

log = logging.getLogger("ai.llm")

T = TypeVar("T", bound=BaseModel)
Source = Literal["llm", "cache", "recorded"]

_record_lock = threading.Lock()
_STRIP_KEYS = {
    "title",
    "default",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "minLength",
    "maxLength",
    "minItems",
    "maxItems",
    "pattern",
    "format",
}


def strict_schema(model: type[BaseModel]) -> dict[str, Any]:
    """Pydantic JSON schema -> a self-contained schema for structured outputs.

    Inlines $refs, closes every object (additionalProperties: false, all keys required)
    and drops validation keywords; Pydantic re-validates the result afterwards.
    """
    raw = model.model_json_schema()
    defs = raw.pop("$defs", {})

    def walk(node: Any) -> Any:
        if isinstance(node, list):
            return [walk(n) for n in node]
        if not isinstance(node, dict):
            return node
        if "$ref" in node:
            name = node["$ref"].split("/")[-1]
            return walk(copy.deepcopy(defs[name]))
        out = {k: walk(v) for k, v in node.items() if k not in _STRIP_KEYS}
        if out.get("type") == "object" and "properties" in out:
            out["additionalProperties"] = False
            out["required"] = list(out["properties"].keys())
        if out.get("type") == "object" and "properties" not in out and "additionalProperties" in out:
            # dict[str, X] maps are not allowed in strict schemas; callers avoid them in LLM outputs.
            out.pop("additionalProperties")
        return out

    return walk(raw)


@lru_cache(maxsize=1)
def _anthropic_client() -> Any:
    import anthropic

    return anthropic.Anthropic(api_key=settings.llm_api_key, timeout=120.0, max_retries=2)


def provider() -> Literal["anthropic", "ollama", "recorded-only", "none"]:
    if settings.llm_offline:
        return "recorded-only"
    if settings.llm_api_key:
        return "anthropic"
    if settings.ollama_url:
        return "ollama"
    return "none"


def _recorded_path(prompt_name: str):
    return settings.recorded_dir / f"{prompt_name}.json"


def _read_recorded(prompt_name: str) -> dict[str, Any]:
    path = _recorded_path(prompt_name)
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        log.warning("Recorded answers file %s is not valid JSON", path)
        return {}


def _write_recorded(prompt_name: str, key: str, value: Any) -> None:
    with _record_lock:
        data = _read_recorded(prompt_name)
        data[key] = value
        settings.recorded_dir.mkdir(parents=True, exist_ok=True)
        _recorded_path(prompt_name).write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def _call_anthropic(system: str, user: str, schema: dict[str, Any], max_tokens: int, pdf_base64: str | None = None) -> str | None:
    import anthropic

    client = _anthropic_client()
    try:
        response = client.beta.messages.create(
            model=settings.llm_model,
            max_tokens=max_tokens,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            system=system,
            messages=[{"role": "user", "content": _user_content(user, pdf_base64)}],
            output_config={
                "effort": settings.llm_effort,
                "format": {"type": "json_schema", "schema": schema},
            },
        )
    except anthropic.AuthenticationError:
        log.error("LLM_API_KEY was rejected by the Anthropic API")
        return None
    except anthropic.RateLimitError:
        log.warning("Anthropic rate limit hit after retries")
        return None
    except anthropic.APIStatusError as exc:
        log.error("Anthropic API error %s: %s", exc.status_code, exc.message)
        return None
    except anthropic.APIConnectionError:
        log.warning("Could not reach the Anthropic API")
        return None

    if response.stop_reason == "refusal":
        log.warning("LLM declined the request")
        return None
    for block in response.content:
        if block.type == "text":
            return block.text
    return None


def _user_content(user: str, pdf_base64: str | None) -> Any:
    if not pdf_base64:
        return user
    return [
        {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_base64}},
        {"type": "text", "text": user},
    ]


def _call_ollama(system: str, user: str, schema: dict[str, Any]) -> str | None:
    try:
        r = httpx.post(
            f"{settings.ollama_url.rstrip('/')}/api/chat",
            json={
                "model": settings.ollama_model,
                "stream": False,
                "format": schema,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            },
            timeout=120.0,
        )
        r.raise_for_status()
        return r.json().get("message", {}).get("content")
    except (httpx.HTTPError, ValueError) as exc:
        log.warning("Ollama call failed: %s", exc)
        return None


def _parse(model: type[T], text: str | None) -> T | None:
    if not text:
        return None
    try:
        return model.model_validate_json(text)
    except ValidationError:
        # Some providers wrap JSON in prose; take the outermost object.
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            try:
                return model.model_validate_json(text[start : end + 1])
            except ValidationError:
                pass
    log.warning("LLM output did not match %s", model.__name__)
    return None


def generate(
    prompt_name: str,
    model: type[T],
    *,
    max_tokens: int = 4000,
    cache_input: Any = None,
    pdf_base64: str | None = None,
    **variables: object,
) -> tuple[T | None, Source | None]:
    """Fill a prompt file and get back a validated `model`, or (None, None)."""
    prompt = load_prompt(prompt_name)
    user = prompt.render(**variables)
    key = cache.make_key(
        prompt_name,
        {"input": cache_input if cache_input is not None else user, "pdf": (pdf_base64 or "")[:64] + str(len(pdf_base64 or "")), "model": settings.llm_model},
    )

    cached = cache.get(key)
    if cached is not None:
        parsed = _parse(model, json.dumps(cached))
        if parsed:
            return parsed, "cache"

    recorded = _read_recorded(prompt_name).get(key)
    if recorded is not None:
        parsed = _parse(model, json.dumps(recorded))
        if parsed:
            return parsed, "recorded"

    which = provider()
    if which in ("none", "recorded-only"):
        return None, None

    schema = strict_schema(model)
    text = _call_anthropic(prompt.system, user, schema, max_tokens, pdf_base64) if which == "anthropic" else None
    if text is None and settings.ollama_url and not pdf_base64:
        text = _call_ollama(prompt.system, user, schema)

    parsed = _parse(model, text)
    if parsed is None:
        return None, None

    value = parsed.model_dump(mode="json")
    cache.set(key, value)
    if settings.llm_record:
        _write_recorded(prompt_name, key, value)
    return parsed, "llm"


def llm_reachable() -> bool:
    """Cheap reachability check for /health (does not spend tokens)."""
    which = provider()
    if which == "anthropic":
        try:
            r = httpx.get("https://api.anthropic.com", timeout=3.0)
            return r.status_code < 500
        except httpx.HTTPError:
            return False
    if which == "ollama":
        try:
            return httpx.get(f"{settings.ollama_url.rstrip('/')}/api/tags", timeout=3.0).status_code == 200
        except httpx.HTTPError:
            return False
    return which == "recorded-only"
