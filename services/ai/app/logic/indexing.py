"""F7/H9 repo indexing: split code by function/class (tree-sitter), embed, save to CodeChunk,
plus bottom-up folder summaries cached as kind='folder_summary' chunks."""

from __future__ import annotations

import logging
import posixpath
import re
from collections import defaultdict

from pydantic import BaseModel

from .. import db, embeddings, llm
from ..schemas import IndexFile, IndexRepoRequest, IndexRepoResponse

log = logging.getLogger("ai.indexing")

SKIP_DIRS = {"node_modules", "vendor", "dist", "build", ".git", "__pycache__", ".next", "venv", ".venv", "third_party", "coverage"}
SKIP_FILES = {"package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock", "Cargo.lock", "go.sum", "composer.lock", "Pipfile.lock"}
BINARY_EXT = {".png", ".jpg", ".jpeg", ".gif", ".ico", ".pdf", ".zip", ".gz", ".woff", ".woff2", ".ttf", ".mp4", ".mp3", ".jar", ".so", ".dll", ".exe", ".bin", ".lock", ".min.js"}
LANG_BY_EXT = {".ts": "typescript", ".tsx": "tsx", ".js": "javascript", ".jsx": "javascript", ".mjs": "javascript", ".py": "python", ".go": "go", ".java": "java", ".rs": "rust", ".rb": "ruby"}
TS_NODE_TYPES = {
    "function_declaration", "class_declaration", "method_definition", "function_definition", "class_definition",
    "lexical_declaration", "export_statement", "method_declaration", "type_declaration", "interface_declaration",
}
MAX_CHUNK_LINES = 80


def should_skip(path: str, content: str) -> bool:
    parts = path.split("/")
    if any(p in SKIP_DIRS for p in parts[:-1]) or parts[-1] in SKIP_FILES:
        return True
    lower = path.lower()
    if any(lower.endswith(ext) for ext in BINARY_EXT):
        return True
    if "\x00" in content[:2000] or len(content) > 400_000:
        return True
    return False


def _window_chunks(path: str, lines: list[str]) -> list[dict]:
    """Fallback splitter: break at top-level def/class/function lines, cap chunk size."""
    starts = [0]
    boundary = re.compile(r"^(export\s+)?(async\s+)?(def|class|function|func|interface|type|const\s+\w+\s*=\s*(async\s*)?\()")
    for i, line in enumerate(lines):
        if i and boundary.match(line):
            starts.append(i)
    starts.append(len(lines))
    chunks = []
    for a, b in zip(starts, starts[1:]):
        for s in range(a, b, MAX_CHUNK_LINES):
            e = min(b, s + MAX_CHUNK_LINES)
            body = "\n".join(lines[s:e]).strip()
            if body:
                chunks.append({"path": path, "startLine": s + 1, "endLine": e, "content": body, "kind": "code"})
    return chunks


def _tree_sitter_chunks(path: str, content: str, lang: str) -> list[dict] | None:
    try:
        from tree_sitter_language_pack import get_parser
    except ImportError:
        return None
    try:
        parser = get_parser(lang)  # type: ignore[arg-type]
    except Exception:  # noqa: BLE001 - unsupported language name
        return None
    tree = parser.parse(content.encode("utf-8"))
    lines = content.splitlines()
    chunks: list[dict] = []
    covered_until = 0
    for node in tree.root_node.children:
        if node.type not in TS_NODE_TYPES:
            continue
        start, end = node.start_point[0], node.end_point[0] + 1
        if start > covered_until and "\n".join(lines[covered_until:start]).strip():
            chunks.append({"path": path, "startLine": covered_until + 1, "endLine": start, "content": "\n".join(lines[covered_until:start]).strip(), "kind": "code"})
        for s in range(start, end, MAX_CHUNK_LINES):
            e = min(end, s + MAX_CHUNK_LINES)
            chunks.append({"path": path, "startLine": s + 1, "endLine": e, "content": "\n".join(lines[s:e]), "kind": "code"})
        covered_until = end
    if covered_until < len(lines) and "\n".join(lines[covered_until:]).strip():
        chunks.append({"path": path, "startLine": covered_until + 1, "endLine": len(lines), "content": "\n".join(lines[covered_until:]).strip(), "kind": "code"})
    return chunks or None


def chunk_file(f: IndexFile) -> list[dict]:
    ext = posixpath.splitext(f.path)[1].lower()
    lang = LANG_BY_EXT.get(ext)
    if lang:
        ts = _tree_sitter_chunks(f.path, f.content, lang)
        if ts:
            return ts
    return _window_chunks(f.path, f.content.splitlines())


class _Summary(BaseModel):
    summary: str


def _symbols(text: str) -> list[str]:
    return re.findall(r"(?:function|class|def|interface|type)\s+(\w+)", text)[:6]


def folder_summaries(files: list[IndexFile]) -> list[dict]:
    """Bottom-up: summarise deepest folders first, feeding child summaries into parents."""
    by_dir: dict[str, list[IndexFile]] = defaultdict(list)
    for f in files:
        by_dir[posixpath.dirname(f.path)].append(f)
    all_dirs = set(by_dir)
    for d in list(all_dirs):
        while d:
            d = posixpath.dirname(d)
            all_dirs.add(d)
    summaries: dict[str, str] = {}
    for d in sorted(all_dirs, key=lambda x: x.count("/") if x else -1, reverse=True):
        file_lines = [f"- {posixpath.basename(f.path)}: {', '.join(_symbols(f.content)) or 'no top-level symbols'}" for f in by_dir.get(d, [])]
        child_lines = [f"- {posixpath.basename(c)}/: {s}" for c, s in summaries.items() if posixpath.dirname(c) == d and c != d]
        listing = "\n".join(file_lines + child_lines) or "(empty)"
        result, _ = llm.generate("folder-summary", _Summary, max_tokens=600, folder=d or "(repo root)", listing=listing)
        if result:
            summaries[d] = result.summary
        else:
            names = [posixpath.basename(f.path) for f in by_dir.get(d, [])][:5]
            subs = [posixpath.basename(c) + "/" for c in summaries if posixpath.dirname(c) == d and c != d][:4]
            summaries[d] = "Contains " + ", ".join(names + subs) + "." if names or subs else "Empty folder."
    return [
        {"path": d or ".", "startLine": 0, "endLine": 0, "content": s, "kind": "folder_summary"}
        for d, s in summaries.items()
    ]


def index_repo(req: IndexRepoRequest) -> IndexRepoResponse:
    kept = [f for f in req.files if not should_skip(f.path, f.content)]
    chunks = [c for f in kept for c in chunk_file(f)]
    folders = folder_summaries(kept)
    rows = chunks + folders

    vectors = embeddings.embed([f"{r['path']}\n{r['content']}" for r in rows]) if rows else None
    if vectors:
        for r, v in zip(rows, vectors):
            r["embedding"] = v

    saved = db.save_chunks(req.repo, req.commit, rows) if rows else False
    return IndexRepoResponse(
        repo=req.repo,
        commit=req.commit,
        filesIndexed=len(kept),
        filesSkipped=len(req.files) - len(kept),
        chunks=len(chunks),
        folderSummaries=len(folders),
        embedded=vectors is not None,
        saved=saved,
    )
