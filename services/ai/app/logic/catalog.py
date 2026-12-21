"""Skill catalogue used when callers don't send their own list (mirrors mock/skills.ts)."""

from __future__ import annotations

SKILLS: dict[str, tuple[str, list[str]]] = {
    "Git basics": ("Git & GitHub", ["git", "commit", "clone"]),
    "Branching": ("Git & GitHub", ["branch", "checkout"]),
    "Pull requests": ("Git & GitHub", ["pull request", " pr "]),
    "Code review": ("Git & GitHub", ["code review", "review"]),
    "Merge conflicts": ("Git & GitHub", ["merge conflict", "conflict"]),
    "GitHub Issues": ("Git & GitHub", ["issue tracker", "triage"]),
    "Rebase & history": ("Git & GitHub", ["rebase", "squash"]),
    "JavaScript": ("Languages", ["javascript", " js ", "node"]),
    "TypeScript": ("Languages", ["typescript", " ts "]),
    "Python": ("Languages", ["python", "pandas", "django", "flask"]),
    "Java": ("Languages", ["java ", "spring"]),
    "C++": ("Languages", ["c++", "cpp"]),
    "Go": ("Languages", ["golang", " go "]),
    "SQL": ("Languages", ["sql", "query", "queries"]),
    "HTML & CSS": ("Web", ["html", "css"]),
    "React": ("Web", ["react", "jsx", "component"]),
    "Next.js": ("Web", ["next.js", "nextjs"]),
    "Tailwind CSS": ("Web", ["tailwind"]),
    "Accessibility": ("Web", ["accessib", "a11y", "screen reader", "aria", "keyboard"]),
    "REST APIs": ("Web", ["rest", "endpoint", "api"]),
    "Web performance": ("Web", ["performance", "lighthouse", "offline", "cache"]),
    "Node.js": ("Backend & Data", ["node", "express", "npm"]),
    "Express": ("Backend & Data", ["express"]),
    "FastAPI": ("Backend & Data", ["fastapi"]),
    "PostgreSQL": ("Backend & Data", ["postgres", "postgresql"]),
    "Redis": ("Backend & Data", ["redis", "queue"]),
    "Data modelling": ("Backend & Data", ["schema", "data model", "dedupe", "index"]),
    "Data visualisation": ("Backend & Data", ["dashboard", "chart", "visuali", "graph"]),
    "Docker": ("DevOps & Tools", ["docker", "container"]),
    "CI/CD": ("DevOps & Tools", ["ci", "github actions", "pipeline"]),
    "Linux shell": ("DevOps & Tools", ["bash", "shell", "linux"]),
    "Cloud deploy": ("DevOps & Tools", ["deploy", "vercel", "aws", "render"]),
    "Logging & monitoring": ("DevOps & Tools", ["log", "monitor", "metrics", "alert"]),
    "Kubernetes": ("DevOps & Tools", ["kubernetes", "k8s"]),
    "Unit testing": ("Engineering practice", ["test", "pytest", "jest", "vitest"]),
    "Debugging": ("Engineering practice", ["bug", "debug", "crash", "fix"]),
    "Documentation": ("Engineering practice", ["docs", "readme", "document"]),
    "Reading unfamiliar code": ("Engineering practice", ["codebase", "legacy"]),
    "Refactoring": ("Engineering practice", ["refactor", "clean up"]),
    "Security basics": ("Engineering practice", ["security", "auth", "kyc", "xss"]),
}

# Share of students who have each skill (lower = rarer). Used by the difficulty rubric.
DEFAULT_RARITY: dict[str, float] = {
    "Git basics": 0.9, "TypeScript": 0.45, "JavaScript": 0.6, "Python": 0.6, "React": 0.45, "Node.js": 0.35,
    "Unit testing": 0.35, "Debugging": 0.5, "HTML & CSS": 0.6, "Accessibility": 0.15, "Redis": 0.1,
    "Docker": 0.2, "PostgreSQL": 0.25, "FastAPI": 0.15, "Data visualisation": 0.2, "Kubernetes": 0.05,
    "CI/CD": 0.15, "Logging & monitoring": 0.1, "Data modelling": 0.15, "Web performance": 0.1,
    "Next.js": 0.25, "Tailwind CSS": 0.3, "Go": 0.08, "SQL": 0.4, "Security basics": 0.1,
}

LANGUAGE_TO_SKILL = {
    "typescript": "TypeScript", "javascript": "JavaScript", "python": "Python", "java": "Java", "go": "Go",
    "c++": "C++", "html": "HTML & CSS", "css": "HTML & CSS", "dockerfile": "Docker", "shell": "Linux shell",
    "yaml": "CI/CD", "sql": "SQL", "plpgsql": "PostgreSQL", "mdx": "Documentation", "markdown": "Documentation",
}

LEVEL_VALUE = {"Beginner": 0.5, "Working": 0.8, "Strong": 1.0}
LEVEL_RANK = {"Beginner": 1, "Working": 2, "Strong": 3}


def match_skills(text: str, known: list[str] | None = None) -> list[str]:
    """Skills mentioned in free text, by name or alias."""
    hay = f" {text.lower()} "
    names = known or list(SKILLS)
    found: list[str] = []
    for name in names:
        aliases = SKILLS.get(name, ("", []))[1]
        if name.lower() in hay or any(a in hay for a in aliases):
            found.append(name)
    return found
