"""Settings read from environment variables (see the repo's .env.example)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVICE_ROOT.parent.parent


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None or value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    use_mocks: bool = field(default_factory=lambda: _bool("USE_MOCKS", True))
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", ""))
    redis_url: str = field(default_factory=lambda: os.getenv("REDIS_URL", ""))
    llm_api_key: str = field(default_factory=lambda: os.getenv("LLM_API_KEY", ""))
    llm_model: str = field(default_factory=lambda: os.getenv("LLM_MODEL", "claude-opus-5-5"))
    llm_effort: str = field(default_factory=lambda: os.getenv("LLM_EFFORT", "medium"))
    ollama_url: str = field(default_factory=lambda: os.getenv("OLLAMA_URL", ""))
    ollama_model: str = field(default_factory=lambda: os.getenv("OLLAMA_MODEL", "llama3.1"))
    # H2: offline = only cache + recorded answers, never call a provider.
    llm_offline: bool = field(default_factory=lambda: _bool("LLM_OFFLINE", False))
    # H2: record every live LLM answer into services/ai/recorded/*.json.
    llm_record: bool = field(default_factory=lambda: _bool("LLM_RECORD", False))
    prompts_dir: Path = field(default_factory=lambda: Path(os.getenv("PROMPTS_DIR", str(REPO_ROOT / "prompts"))))
    recorded_dir: Path = field(default_factory=lambda: SERVICE_ROOT / "recorded")
    cache_dir: Path = field(default_factory=lambda: SERVICE_ROOT / ".cache")
    embedding_model: str = field(default_factory=lambda: os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5"))
    replay_docker: bool = field(default_factory=lambda: _bool("REPLAY_DOCKER", True))


settings = Settings()
