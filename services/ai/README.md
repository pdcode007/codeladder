# AI service (`services/ai`)

A FastAPI app that holds every AI feature behind small, typed routes. The web app and the worker call it over HTTP. Schemas live in `app/schemas.py` (Pydantic). `npm run generate-types` turns them into `packages/types/src/ai.gen.ts`.

## Run

```bash
python -m venv .venv
.venv/Scripts/pip install -r requirements-dev.txt     # macOS/Linux: .venv/bin/pip
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
```

- Docs are at http://localhost:8000/docs. `GET /health` reports the LLM mode, database and Docker availability.
- Optional ML extras (`requirements-ml.txt`) add sentence-transformers embeddings and tree-sitter parsing. Without them the service falls back to keyword similarity.
- In Docker: `docker compose --profile ai up -d`. That container has no Docker of its own, so replay tests only run when the service runs on the host.

## Routes

| Route | Feature |
|---|---|
| `POST /placement` | Onboarding: place a student on a rung from answers + GitHub signals |
| `POST /match/issues`, `POST /match/applicants` | Skill-overlap ranking with reasons |
| `POST /explain` | Repo explainer chat with file/line references |
| `POST /replay/run` | Run a student's fix in a sandboxed container (`--network none`) and compare it with the real fix |
| `POST /explain-back/questions`, `POST /explain-back/grade` | Explain-back check |
| `POST /problems/structure`, `POST /problems/difficulty` | Turn a company's text or PDF into a problem card; re-estimate difficulty |
| `POST /teams/suggest`, `POST /mentors/suggest` | Team formation with skill coverage and flags |
| `POST /summary/weekly` | Weekly team summary |
| `POST /index/repo` | Index a repo (chunks, embeddings, folder summaries) |
| `POST /sandbox/review` | Friendly review comment on sandbox PRs |
| `POST /issues/tag` | Skill tags for live issues |

## LLM calls (`app/llm.py`)

- **Provider order:** answer cache → recorded answers → Claude (`LLM_API_KEY`, model `LLM_MODEL`, default `claude-opus-5-5`) → Ollama (`OLLAMA_URL`) → a deterministic fallback in `app/logic/*`. The app keeps working with no key.
- **Claude settings:**
  - Structured JSON output.
  - Effort from `LLM_EFFORT`.
  - Server-side refusal fallbacks are enabled (`fallbacks="default"`), so a declined request is retried on a fallback model.
  - PDFs are sent as document blocks.
- **Offline demo (H2):**
  - `LLM_RECORD=true` saves live answers to `recorded/`.
  - `LLM_OFFLINE=true` uses only the cache and recorded answers.
- Prompts are Markdown files in `../../prompts` (`PROMPTS_DIR` overrides the location).

## Tests

```bash
.venv/Scripts/python -m pytest -q
```
