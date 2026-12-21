"""CodeLadder AI service (FastAPI). Called only by the web app and the worker."""

from __future__ import annotations

import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from . import cache, db, embeddings, llm
from .config import settings
from .logic.replay import docker_available
from .routes import router
from .schemas import HealthResponse

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("ai")

app = FastAPI(
    title="CodeLadder AI service",
    version="0.1.0",
    description="Matching, explainer, replay, explain-back, problem structuring, teams and summaries.",
)


@app.middleware("http")
async def request_logging(request: Request, call_next):  # type: ignore[no-untyped-def]
    """H10: every request gets an id; errors are logged with route + caller."""
    request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
    caller = request.headers.get("x-user-id", "-")
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        log.exception("request_id=%s user=%s %s %s failed", request_id, caller, request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={"error": {"code": "internal_error", "message": "The AI service hit an error.", "requestId": request_id}},
        )
    ms = (time.perf_counter() - start) * 1000
    level = logging.WARNING if response.status_code >= 400 else logging.INFO
    log.log(level, "request_id=%s user=%s %s %s %s %.0fms", request_id, caller, request.method, request.url.path, response.status_code, ms)
    response.headers["x-request-id"] = request_id
    return response


@app.get("/health", response_model=HealthResponse, tags=["H12"])
def health() -> HealthResponse:
    return HealthResponse(
        ok=True,
        mocks=settings.use_mocks,
        database=db.ok(),
        redis=cache.redis_ok(),
        llm=llm.provider(),
        embeddings=embeddings.available(),
        docker=docker_available(),
    )


app.include_router(router)
