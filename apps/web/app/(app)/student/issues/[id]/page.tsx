"use client";

import Link from "next/link";
import { use, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import type { CodeReference, IssueWorkspace } from "@codeladder/types";
import { CodeChat } from "@/components/code/code-chat";
import { CodeEditor } from "@/components/code/code-editor";
import { FileTree } from "@/components/code/file-tree";
import { MatchMeter } from "@/components/shared/bits";
import { Markdown } from "@/components/shared/markdown";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

/** F6 + F7: issue page with contribution checklist, read-only code and the explainer chat. */
export default function IssueWorkspacePage({ params }: PageProps<"/student/issues/[id]">) {
  const { id } = use(params);
  const state = useApi<IssueWorkspace>(`/api/issues/${id}`);
  if (state.error) return <div className="p-8"><ErrorState error={state.error} onRetry={state.reload} /></div>;
  if (!state.data) return <div className="p-8"><LoadingState rows={5} /></div>;
  return <Workspace key={id} ws={state.data} />;
}

function storageKey(id: string) {
  return `codeladder.checklist.${id}`;
}

function Workspace({ ws }: { ws: IssueWorkspace }) {
  const { issue } = ws;
  const [path, setPath] = useState<string | null>(ws.files[0]?.path ?? null);
  const [highlight, setHighlight] = useState<{ line: number; endLine?: number } | null>(null);
  const [selection, setSelection] = useState<{ startLine: number; endLine: number } | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    const base = Object.fromEntries(ws.checklist.map((c) => [c.id, c.done]));
    try {
      return { ...base, ...JSON.parse(window.localStorage.getItem(storageKey(issue.id)) ?? "{}") };
    } catch {
      return base;
    }
  });
  const content = ws.files.find((f) => f.path === path)?.content ?? "";

  function toggle(id: string, v: boolean) {
    const next = { ...checked, [id]: v };
    setChecked(next);
    try {
      window.localStorage.setItem(storageKey(issue.id), JSON.stringify(next));
    } catch {
      /* storage blocked: checklist still works for this visit */
    }
  }
  function jump(ref: CodeReference) {
    if (!ws.files.some((f) => f.path === ref.path)) return;
    setPath(ref.path);
    setHighlight({ line: ref.line, endLine: ref.endLine });
  }

  return (
    <div className="flex h-[calc(100dvh-var(--spacing-topbar))] min-h-[40rem] flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
        <Link href="/student/issues" className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="Back to issues">
          <ArrowLeft />
        </Link>
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-muted-foreground">
            {issue.repo}#{issue.issueNumber}
          </p>
          <h1 className="truncate font-sans text-base font-semibold">{issue.title}</h1>
        </div>
        <MatchMeter value={issue.matchPercent} className="ml-2" />
        <a href={issue.url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: "sm" }), "ml-auto gap-1.5 rounded-full bg-brand-gradient")}>
          Open on GitHub <ExternalLink className="size-3.5" />
        </a>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[12rem_1fr_21rem] 2xl:grid-cols-[15rem_1fr_26rem]">
        <div className="min-h-0 overflow-y-auto border-r border-border bg-surface/40">
          <p className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Files</p>
          <FileTree tree={ws.tree} selected={path} onSelect={(p) => { setPath(p); setHighlight(null); }} />
        </div>
        <div className="flex min-h-0 flex-col">
          <div className="border-b border-border px-3 py-1.5 font-mono text-xs text-muted-foreground">{path ?? "No files indexed yet"} · read-only</div>
          <div className="min-h-0 flex-1">{path && <CodeEditor path={path} value={content} readOnly highlight={highlight} onSelectLines={setSelection} />}</div>
        </div>
        <div className="flex min-h-0 flex-col border-l border-border">
          <Tabs defaultValue="issue" className="flex min-h-0 flex-1 flex-col gap-0">
            <TabsList variant="line" className="w-full justify-start border-b border-border px-2">
              <TabsTrigger value="issue">Issue & checklist</TabsTrigger>
              <TabsTrigger value="chat">Ask the code</TabsTrigger>
            </TabsList>
            <TabsContent value="issue" className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">{issue.reason}</p>
              <Markdown text={issue.body} className="text-foreground/90" />
              <div>
                <p className="mb-2 text-sm font-medium">Your contribution checklist</p>
                <ul className="space-y-2">
                  {ws.checklist.map((c) => (
                    <li key={c.id} className="flex items-start gap-2.5 text-sm">
                      <Checkbox checked={Boolean(checked[c.id])} onCheckedChange={(v) => toggle(c.id, Boolean(v))} aria-label={c.label} className="mt-0.5" />
                      <span className={cn(checked[c.id] && "text-muted-foreground line-through")}>{c.label}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">When your PR is merged we&apos;ll notice, add it to your profile, and ask 3 quick questions about it.</p>
              </div>
            </TabsContent>
            <TabsContent value="chat" className="min-h-0 flex-1">
              <CodeChat repo={issue.repo} currentPath={path} selection={selection} onReference={jump} suggestions={["What does this repo do?", "Where should I start for this issue?", "How are tests run here?"]} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
