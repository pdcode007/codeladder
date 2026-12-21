# prompts/ (H11)

Every LLM prompt lives here, so prompts can be tuned without code changes.

Each file has a `# System` section and a `# User` section. `{{name}}` placeholders in the user section are filled in by the AI service (`services/ai/app/prompts.py`). Answers are cached and can be recorded for offline demos (H2) — see `services/ai/README.md`.

| File | Used by |
|---|---|
| `explain.md` | `POST /explain` — repo explainer chat (F7) |
| `folder-summary.md` | `POST /index/repo` — bottom-up folder summaries |
| `replay-compare.md` | `POST /replay/run` — your fix vs. the maintainer's (F5) |
| `explainback-questions.md` | `POST /explain-back/questions` (F8) |
| `explainback-grade.md` | `POST /explain-back/grade` (F8) |
| `problem-structure.md` | `POST /problems/structure` (F11) |
| `issue-tags.md` | `POST /issues/tag` — skill tags for live issues (F6) |
| `weekly-summary.md` | `POST /summary/weekly` (F18) |
| `sandbox-review.md` | `POST /sandbox/review` — sandbox bot comment (F4) |
