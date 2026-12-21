"""F5 Replay: run the student's edit in a throw-away Docker container and score it.

Score = tests passed (60%) + similarity to the real fix (25%) + hints not used (15%).
"""

from __future__ import annotations

import difflib
import logging
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from pydantic import BaseModel

from .. import llm
from ..config import settings
from ..schemas import ReplayRunRequest, ReplayRunResponse

log = logging.getLogger("ai.replay")


def unified_diff(original: dict[str, str], edited: dict[str, str]) -> str:
    parts: list[str] = []
    for path in sorted(set(original) | set(edited)):
        before = original.get(path, "")
        after = edited.get(path, before)
        if before == after:
            continue
        parts.append(f"diff --git a/{path} b/{path}\n")
        parts.extend(
            difflib.unified_diff(
                before.splitlines(keepends=True),
                after.splitlines(keepends=True),
                fromfile=f"a/{path}",
                tofile=f"b/{path}",
                n=2,
            )
        )
    text = "".join(parts)
    return text if text.endswith("\n") or not text else text + "\n"


def changed_lines(diff: str) -> list[str]:
    out = []
    for line in diff.splitlines():
        if line.startswith(("+++", "---")):
            continue
        if line.startswith(("+", "-")):
            body = re.sub(r"\s+", " ", line[1:]).strip()
            if body:
                out.append(line[0] + body)
    return out


def diff_similarity(student_diff: str, real_diff: str) -> float:
    """How close the student's changed lines are to the maintainer's (0-1)."""
    a, b = changed_lines(student_diff), changed_lines(real_diff)
    if not a or not b:
        return 0.0
    # Line-level overlap plus character-level closeness, so near-identical lines still count.
    line_ratio = difflib.SequenceMatcher(None, a, b).ratio()
    char_ratio = difflib.SequenceMatcher(None, "\n".join(a), "\n".join(b)).ratio()
    return round(0.5 * line_ratio + 0.5 * char_ratio, 4)


_PATTERNS = [
    # vitest / jest: "Tests  5 passed | 1 failed (6)" or "Tests: 1 failed, 5 passed, 6 total"
    (re.compile(r"Tests?:?\s+(?:(\d+)\s+failed[,|\s]+)?(\d+)\s+passed(?:[,|\s]+(\d+)\s+failed)?", re.I), "js"),
    # pytest: "5 passed, 1 failed in 0.12s"
    (re.compile(r"(?:(\d+)\s+failed,\s*)?(\d+)\s+passed(?:,\s*(\d+)\s+failed)?", re.I), "py"),
]


def parse_test_counts(output: str, exit_code: int) -> tuple[int, int]:
    for pattern, _ in _PATTERNS:
        m = pattern.search(output)
        if m:
            failed = int(m.group(1) or m.group(3) or 0)
            passed = int(m.group(2))
            return passed, passed + failed
    failed_only = re.search(r"(\d+)\s+failed", output)
    if failed_only:
        return 0, int(failed_only.group(1))
    return (1, 1) if exit_code == 0 else (0, 1)


def docker_available() -> bool:
    if not settings.replay_docker or shutil.which("docker") is None:
        return False
    try:
        return subprocess.run(["docker", "info"], capture_output=True, timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def run_in_container(req: ReplayRunRequest) -> tuple[bool, int, int, str]:
    """Copy edited files into a fresh container at the parent commit, run tests with no network."""
    if not docker_available():
        return False, 0, 0, "Replay sandbox unavailable: Docker is not running on the AI service host."

    with tempfile.TemporaryDirectory(prefix="replay-") as tmp:
        overlay = Path(tmp)
        for f in req.files:
            target = (overlay / f.path).resolve()
            if not str(target).startswith(str(overlay.resolve())):
                return False, 0, 0, f"Refused path outside the repo: {f.path}"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(f.content, encoding="utf-8")

        name = f"replay-{req.replayIssueId}-{next(tempfile._get_candidate_names())}"  # noqa: SLF001
        cmd = [
            "docker", "run", "--rm", "--name", name,
            "--network", "none",
            "--memory", "1g", "--cpus", "1", "--pids-limit", "256",
            "-v", f"{overlay}:/overlay:ro",
            req.image,
            "sh", "-c", f"cp -r /overlay/. /workspace/ && cd /workspace && {req.testCommand}",
        ]
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=req.timeoutSeconds)
            output = (proc.stdout + "\n" + proc.stderr).strip()
            passed, total = parse_test_counts(output, proc.returncode)
            return True, passed, total, output[-6000:]
        except subprocess.TimeoutExpired:
            subprocess.run(["docker", "rm", "-f", name], capture_output=True)
            return True, 0, 1, f"Tests timed out after {req.timeoutSeconds} seconds."


class _Explanation(BaseModel):
    explanation: str


def explain_differences(your_diff: str, real_diff: str, tests_ok: bool) -> str:
    result, _ = llm.generate(
        "replay-compare",
        _Explanation,
        max_tokens=1500,
        your_diff=your_diff or "(no changes)",
        real_diff=real_diff,
        tests="passed" if tests_ok else "did not all pass",
    )
    if result:
        return result.explanation
    a, b = set(changed_lines(your_diff)), set(changed_lines(real_diff))
    same = len(a & b)
    if not a:
        return "You didn't change any files yet. Make an edit and run the tests again."
    if same == len(b):
        return "Your change matches the maintainer's fix line for line."
    only_real = [l[1:] for l in b - a if l.startswith("+")][:2]
    note = f" The maintainer also added: {'; '.join(only_real)}." if only_real else ""
    return f"{same} of {len(b)} changed lines match the maintainer's fix.{note}"


def run(req: ReplayRunRequest) -> ReplayRunResponse:
    original = {f.path: f.content for f in req.originalFiles}
    edited = {f.path: f.content for f in req.files}
    your_diff = unified_diff(original, edited)
    hint_score = max(0.0, 1.0 - (req.hintsUsed / req.maxHints if req.maxHints else 0.0))

    if not your_diff.strip():
        return ReplayRunResponse(
            ran=False,
            testsPassed=0,
            testsTotal=0,
            testOutput="No changes to test — edit a file first.",
            yourDiff="",
            similarity=0.0,
            score=0.0,
            breakdown={"tests": 0.0, "similarity": 0.0, "hints": 0.0},
            explanation="You didn't change any files yet. Make an edit and run the tests again.",
        )

    ran, passed, total, output = run_in_container(req)
    tests_ratio = passed / total if total else 0.0
    similarity = diff_similarity(your_diff, req.realDiff)
    breakdown = {
        "tests": round(60 * tests_ratio, 1),
        "similarity": round(25 * similarity, 1),
        "hints": round(15 * hint_score, 1),
    }
    return ReplayRunResponse(
        ran=ran,
        testsPassed=passed,
        testsTotal=total,
        testOutput=output,
        yourDiff=your_diff,
        similarity=similarity,
        score=round(sum(breakdown.values()), 1) if ran else 0.0,
        breakdown=breakdown if ran else {"tests": 0.0, "similarity": breakdown["similarity"], "hints": 0.0},
        explanation=explain_differences(your_diff, req.realDiff, ran and passed == total and total > 0),
    )
