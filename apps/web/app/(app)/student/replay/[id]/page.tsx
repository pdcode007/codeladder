"use client";

import Link from "next/link";
import { use, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Lightbulb, Loader2, Play, RotateCcw, XCircle } from "lucide-react";
import type { CodeReference, ReplayRunResult, ReplayWorkspace } from "@codeladder/types";
import { CodeChat } from "@/components/code/code-chat";
import { CodeEditor } from "@/components/code/code-editor";
import { FileTree } from "@/components/code/file-tree";
import { DiffView, DifficultyBadge } from "@/components/shared/bits";
import { Markdown } from "@/components/shared/markdown";
import { ErrorState, InlineError, LoadingState } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/** F5 workspace: issue, file tree, editable code, explainer chat, run tests, compare with the real fix. */
export default function ReplayWorkspacePage({ params }: PageProps<"/student/replay/[id]">) {
  const { id } = use(params);
  const state = useApi<ReplayWorkspace>(`/api/replay/${id}`);

  if (state.error) return <div className="p-8"><ErrorState error={state.error} onRetry={state.reload} /></div>;
  if (!state.data) return <div className="p-8"><LoadingState rows={5} /></div>;
  return <Workspace key={id} ws={state.data} />;
}

function Workspace({ ws }: { ws: ReplayWorkspace }) {
  const { issue } = ws;
  const original = useMemo(() => Object.fromEntries(ws.files.map((f) => [f.path, f.content])), [ws.files]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const firstChanged = issue.filesChanged.find((p) => original[p] !== undefined) ?? ws.files[0]?.path ?? null;
  const [path, setPath] = useState<string | null>(firstChanged);
  const [highlight, setHighlight] = useState<{ line: number; endLine?: number } | null>(null);
  const [selection, setSelection] = useState<{ startLine: number; endLine: number } | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [result, setResult] = useState<ReplayRunResult | null>(null);
  const run = useMutation(() =>
    api<ReplayRunResult>(`/api/replay/${issue.id}/attempt`, {
      body: { files: Object.entries(edits).filter(([p, c]) => c !== original[p]).map(([p, content]) => ({ path: p, content })), hintsUsed: hintsShown },
    }),
  );

  const changed = useMemo(() => new Set(Object.entries(edits).filter(([p, c]) => c !== original[p]).map(([p]) => p)), [edits, original]);
  const content = path ? (edits[path] ?? original[path] ?? "") : "";

  function jump(ref: CodeReference) {
    if (original[ref.path] === undefined) return;
    setPath(ref.path);
    setHighlight({ line: ref.line, endLine: ref.endLine });
  }

  return (
    <div className="flex h-[calc(100dvh-var(--spacing-topbar))] min-h-[40rem] flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
        <Link href="/student/replay" className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))} aria-label="Back to replay list">
          <ArrowLeft />
        </Link>
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-muted-foreground">
            {issue.repo}#{issue.issueNumber} · commit {issue.parentCommit.slice(0, 7)}
          </p>
          <h1 className="truncate font-sans text-base font-semibold">{issue.title}</h1>
        </div>
        <DifficultyBadge difficulty={issue.difficulty} />
        <div className="ml-auto flex items-center gap-2">
          {issue.bestScore !== null && <span className="font-mono text-xs text-muted-foreground">Best: {issue.bestScore}</span>}
          <Button variant="ghost" size="sm" disabled={!changed.size || run.pending} onClick={() => { setEdits({}); setResult(null); }}>
            <RotateCcw /> Reset
          </Button>
          <Button className="h-9 rounded-full bg-brand-gradient px-5 shadow-glow" disabled={run.pending} onClick={async () => { const r = await run.run(); if (r) setResult(r); }}>
            {run.pending ? <Loader2 className="animate-spin" /> : <Play />} {run.pending ? "Running tests…" : "Run tests"}
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[12rem_1fr_21rem] 2xl:grid-cols-[15rem_1fr_26rem]">
        {/* Tree */}
        <div className="min-h-0 overflow-y-auto border-r border-border bg-surface/40">
          <p className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Files</p>
          <FileTree tree={ws.tree} selected={path} onSelect={(p) => { setPath(p); setHighlight(null); }} changed={changed} />
        </div>

        {/* Editor + results */}
        <div className="flex min-h-0 flex-col">
          <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 font-mono text-xs text-muted-foreground">
            {path ?? "Pick a file"}
            {path && issue.filesChanged.includes(path) && <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">touched by the real fix</span>}
          </div>
          <div className={cn("min-h-0", result ? "h-[45%]" : "flex-1")}>
            {path && <CodeEditor path={path} value={content} onChange={(v) => setEdits((e) => ({ ...e, [path]: v }))} highlight={highlight} onSelectLines={setSelection} />}
          </div>
          {run.error && (
            <div className="border-t border-border p-3">
              <InlineError error={run.error} />
            </div>
          )}
          {result && <Results result={result} />}
        </div>

        {/* Side panel */}
        <div className="flex min-h-0 flex-col border-l border-border">
          <Tabs defaultValue="issue" className="flex min-h-0 flex-1 flex-col gap-0">
            <TabsList variant="line" className="w-full justify-start border-b border-border px-2">
              <TabsTrigger value="issue">Issue</TabsTrigger>
              <TabsTrigger value="chat">Ask the code</TabsTrigger>
            </TabsList>
            <TabsContent value="issue" className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              <Markdown text={issue.body} className="text-foreground/90" />
              <div className="rounded-xl border border-border p-3 text-xs text-muted-foreground">
                Tests: <code className="font-mono text-foreground">{issue.testCommand}</code>
                <br />
                Files the real fix touched: {issue.filesChanged.map((f) => <code key={f} className="mr-1 font-mono text-foreground">{f}</code>)}
              </div>
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Lightbulb className="size-4 text-warning" /> Hints <span className="text-xs font-normal text-muted-foreground">(each one costs a few points)</span>
                </p>
                <ol className="space-y-2">
                  {issue.hints.slice(0, hintsShown).map((h, i) => (
                    <li key={i} className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
                      {h}
                    </li>
                  ))}
                </ol>
                {hintsShown < issue.hints.length && (
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => setHintsShown((n) => n + 1)}>
                    Show hint {hintsShown + 1} of {issue.hints.length}
                  </Button>
                )}
              </div>
            </TabsContent>
            <TabsContent value="chat" className="min-h-0 flex-1">
              <CodeChat repo={issue.repo} replayId={issue.id} currentPath={path} selection={selection} onReference={jump} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function Results({ result }: { result: ReplayRunResult }) {
  const passed = result.testsPassed === result.testsTotal && result.testsTotal > 0;
  const good = result.score >= 60 && passed;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto border-t border-border bg-surface/40 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className={cn("grid size-16 place-items-center rounded-2xl font-heading text-2xl", good ? "bg-brand-gradient text-white shadow-glow" : "bg-muted")}>{result.score}</div>
        <div>
          <p className="flex items-center gap-1.5 font-medium">
            {passed ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-destructive" />}
            {result.testsPassed}/{result.testsTotal} tests passed
          </p>
          <p className="text-xs text-muted-foreground">
            Tests {result.breakdown.tests} · Similarity to real fix {result.breakdown.similarity} · Hints −{result.breakdown.hints}
          </p>
        </div>
        {result.explainBackId ? (
          <Link href={`/student/explainback/${result.explainBackId}`} className={cn(buttonVariants(), "ml-auto gap-1.5 rounded-full bg-brand-gradient")}>
            Explain your fix to verify the skill <ArrowRight className="size-4" />
          </Link>
        ) : (
          <p className="ml-auto max-w-xs text-xs text-muted-foreground">{good ? "" : "Score 60+ with all tests passing to unlock the explain-back check."}</p>
        )}
      </div>
      {result.explanation && (
        <Card className="mt-4">
          <CardContent className="p-4">
            <p className="mb-1 text-xs font-medium text-muted-foreground">How your fix differs from the real one</p>
            <Markdown text={result.explanation} className="text-foreground/90" />
          </CardContent>
        </Card>
      )}
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-medium">Your change</p>
          <DiffView diff={result.yourDiff || "(no changes)"} maxHeight="22rem" />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium">The real fix</p>
          <DiffView diff={result.realDiff} maxHeight="22rem" />
        </div>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-muted-foreground">Test output</summary>
        <pre className="mt-2 max-h-60 overflow-auto rounded-lg border border-border bg-code p-3 font-mono text-[11px]">{result.testOutput}</pre>
      </details>
    </div>
  );
}
