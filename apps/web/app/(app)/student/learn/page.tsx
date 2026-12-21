"use client";

import { useState } from "react";
import { Bot, CheckCircle2, Circle, ExternalLink, XCircle } from "lucide-react";
import type { LessonsResponse } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { CopyCommand } from "@/components/shared/copy-command";
import { Markdown } from "@/components/shared/markdown";
import { Async, EmptyState, InlineError } from "@/components/shared/states";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

/** F4: Rung 1 lessons + the sandbox repo bot. */
export default function LearnPage() {
  const state = useApi<LessonsResponse>("/api/lessons");
  const [selected, setSelected] = useState<string | null>(null);
  const save = useMutation((lessonId: string, stepId: string, done: boolean) =>
    api<{ completedStepIds: string[] }>(`/api/lessons/${lessonId}/progress`, { body: { stepId, done } }),
  );

  return (
    <PageContainer eyebrow="Rung 1" title="Learn *Git*" description="Short lessons, then practise in a real sandbox repo. A bot reviews every PR you open there.">
      <Async state={state} isEmpty={(d) => d.lessons.length === 0} empty={<EmptyState title="No lessons yet" body="An admin needs to add lessons." />}>
        {(data) => {
          const lesson = data.lessons.find((l) => l.id === selected) ?? data.lessons.find((l) => l.completedStepIds.length < l.steps.length) ?? data.lessons[0];
          const total = data.lessons.reduce((n, l) => n + l.steps.length, 0);
          const done = data.lessons.reduce((n, l) => n + l.completedStepIds.length, 0);
          return (
            <div className="grid gap-6 xl:grid-cols-[18rem_1fr_22rem]">
              {/* Lesson list */}
              <nav aria-label="Lessons" className="space-y-2">
                <p className="px-1 font-mono text-[11px] text-muted-foreground">
                  {done}/{total} steps done
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-brand-gradient" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                </div>
                {data.lessons.map((l) => {
                  const complete = l.completedStepIds.length === l.steps.length;
                  return (
                    <button
                      key={l.id}
                      onClick={() => setSelected(l.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition-colors",
                        l.id === lesson.id ? "border-primary/50 bg-primary/5" : "border-border hover:bg-muted/40",
                      )}
                    >
                      {complete ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                      <span>
                        <span className="block font-medium">
                          {l.order}. {l.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {l.durationMinutes} min · {l.completedStepIds.length}/{l.steps.length}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Lesson body */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{lesson.title}</CardTitle>
                  <p className="text-sm text-muted-foreground">{lesson.summary}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {lesson.steps.map((s, idx) => {
                    const checked = lesson.completedStepIds.includes(s.id);
                    return (
                      <div key={s.id} className={cn("rounded-xl border p-4", checked ? "border-success/30 bg-success/5" : "border-border")}>
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={checked}
                            disabled={save.pending}
                            aria-label={`Mark "${s.title}" done`}
                            className="mt-0.5"
                            onCheckedChange={async (v) => {
                              const res = await save.run(lesson.id, s.id, Boolean(v));
                              if (res) state.setData((d) => d && { ...d, lessons: d.lessons.map((l) => (l.id === lesson.id ? { ...l, completedStepIds: res.completedStepIds } : l)) });
                            }}
                          />
                          <div className="min-w-0 flex-1 space-y-3">
                            <p className="font-medium">
                              <span className="mr-2 font-mono text-xs text-muted-foreground">{idx + 1}</span>
                              {s.title}
                            </p>
                            <Markdown text={s.body} />
                            {s.command && <CopyCommand command={s.command} />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <InlineError error={save.error} />
                </CardContent>
              </Card>

              {/* Sandbox bot */}
              <aside>
                <Card className="border-brand-sky/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Bot className="size-4 text-[color:var(--brand-sky)]" /> Sandbox review bot
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">Open a PR in the sandbox. The bot checks your branch name, commit message and PR description, then comments with tips.</p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <a href={data.sandbox.repoUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full gap-1.5")}>
                      Open sandbox repo <ExternalLink className="size-3.5" />
                    </a>
                    {data.sandbox.latestReview ? (
                      <div className="space-y-3">
                        <div className="text-xs text-muted-foreground">
                          Latest:{" "}
                          <a href={data.sandbox.latestReview.url} target="_blank" rel="noreferrer" className="text-foreground hover:underline">
                            #{data.sandbox.latestReview.prNumber} {data.sandbox.latestReview.prTitle}
                          </a>{" "}
                          · {timeAgo(data.sandbox.latestReview.createdAt)}
                        </div>
                        <ul className="space-y-2">
                          {data.sandbox.latestReview.checks.map((c) => (
                            <li key={c.label} className="flex items-start gap-2 text-sm">
                              {c.passed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-warning" />}
                              <span>
                                <span className="font-medium">{c.label}</span>
                                <span className="block text-xs text-muted-foreground">{c.note}</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="rounded-lg border border-border bg-surface p-3">
                          <Markdown text={data.sandbox.latestReview.comment} className="text-xs" />
                        </div>
                      </div>
                    ) : (
                      <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">No sandbox PRs yet. Open one and the bot replies within a minute.</p>
                    )}
                  </CardContent>
                </Card>
              </aside>
            </div>
          );
        }}
      </Async>
    </PageContainer>
  );
}
