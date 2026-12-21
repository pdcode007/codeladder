"""Prompt files (H11): every LLM prompt lives in /prompts/*.md, not in code.

A prompt file has a `# System` section and a `# User` section. `{{name}}`
placeholders in the user section are filled from the call's variables.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache

from .config import settings


@dataclass(frozen=True)
class Prompt:
    name: str
    system: str
    user: str

    def render(self, **variables: object) -> str:
        def sub(match: re.Match[str]) -> str:
            key = match.group(1)
            if key not in variables:
                raise KeyError(f"Prompt {self.name!r} needs variable {key!r}")
            return str(variables[key])

        return re.sub(r"\{\{\s*(\w+)\s*\}\}", sub, self.user)


@lru_cache(maxsize=64)
def load(name: str) -> Prompt:
    path = settings.prompts_dir / f"{name}.md"
    text = path.read_text(encoding="utf-8")
    parts = re.split(r"^# (System|User)\s*$", text, flags=re.MULTILINE)
    sections: dict[str, str] = {}
    for i in range(1, len(parts) - 1, 2):
        sections[parts[i].lower()] = parts[i + 1].strip()
    if "system" not in sections or "user" not in sections:
        raise ValueError(f"{path} must have '# System' and '# User' sections")
    return Prompt(name=name, system=sections["system"], user=sections["user"])
