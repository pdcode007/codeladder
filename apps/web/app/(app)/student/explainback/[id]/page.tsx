"use client";

import Link from "next/link";
import { use, useState } from "react";
import { BadgeCheck, CheckCircle2, Lightbulb, Loader2, XCircle } from "lucide-react";
import type { ExplainBack } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { DiffView } from "@/components/shared/bits";
import { ErrorState, InlineError, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const KIND_LABEL = { why: "Why", what_if: "What if", what_breaks: "What breaks" } as const;
const MIN_CHARS = 40;

/** F8: answer 3 questions about your own diff. Pass = 2 of 3; one retry with a hint. */
export default function ExplainBackPage({ params }: PageProps<"/student/explainback/[id]">) {
  const { id } = use(params);
  const state = useApi<ExplainBack>(`/api/explain-back/${id}`);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const submit = useMutation((eb: ExplainBack) =>
    api<ExplainBack>(`/api/explain-back/${eb.id}/answer`, { body: { answers: eb.questions.map((q) => ({ questionId: q.id, answer: answers[q.id] ?? "" })) } }),
  );

  if (state.error) return <PageContainer><ErrorState error={state.error} onRetry={state.reload} /></PageContainer>;
  if (!state.data) return <PageContainer><LoadingState rows={4} /></PageContainer>;
  const eb = state.data;
  const open = eb.status === "pending" || eb.status === "retry";
  const gradeFor = (qid: string) => eb.grades.find((g) => g.questionId === qid);
  const ready = eb.questions.every((q) => (answers[q.id] ?? "").trim().length >= MIN_CHARS);

  return (
    <PageContainer eyebrow={`Explain-back · ${eb.skill || "skill check"}`} title={eb.sourceTitle} description="Answer in your own words — a couple of sentences each. We're checking you understand the change, not your English.">
      {eb.status === "passed" && (
        <Card className="mb-6 border-success/40 bg-success/5">
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <BadgeCheck className="size-8 text-success" />
            <div className="flex-1">
              <p className="font-heading">Skill verified</p>
              <p className="text-sm text-muted-foreground">{eb.skill ? `${eb.skill} now shows as verified on your profile, linked to this check.` : "This now counts as proof on your profile."}</p>
            </div>
            <Link href="/student/skills" className={buttonVariants({ variant: "outline" })}>See my skills</Link>
          </CardContent>
        </Card>
      )}
      {eb.status === "failed" && (
        <Card className="mb-6 border-destructive/40 bg-destructive/5">
          <CardContent className="p-5 text-sm">
            <p className="font-heading">Not this time</p>
            <p className="mt-1 text-muted-foreground">You can try another replay on the same skill — every attempt makes the next one easier.</p>
          </CardContent>
        </Card>
      )}
      {eb.status === "retry" && eb.hint && (
        <Card className="mb-6 border-warning/40 bg-warning/5">
          <CardContent className="flex gap-3 p-5 text-sm">
            <Lightbulb className="size-5 shrink-0 text-warning" />
            <div>
              <p className="font-medium">Almost — one more try</p>
              <p className="mt-1 text-muted-foreground">{eb.hint}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_28rem]">
        <div className="space-y-4">
          {eb.questions.map((q, i) => {
            const g = gradeFor(q.id);
            const value = answers[q.id] ?? "";
            return (
              <Card key={q.id} className={cn(g && (g.good ? "border-success/30" : "border-warning/30"))}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {i + 1} · {KIND_LABEL[q.kind]}
                    </Badge>
                    {g && (g.good ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-warning" />)}
                  </div>
                  <CardTitle className="mt-2 font-sans text-base font-medium leading-snug">{q.text}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {g && <p className={cn("rounded-lg p-2.5 text-xs", g.good ? "bg-success/10 text-success" : "bg-warning/10 text-warning")}>{g.feedback}</p>}
                  {open && (
                    <>
                      <textarea
                        value={value}
                        onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                        rows={4}
                        maxLength={3000}
                        aria-label={`Answer to question ${i + 1}`}
                        placeholder="In your own words…"
                        className="w-full resize-y rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary/50"
                      />
                      <p className={cn("text-right font-mono text-[11px]", value.trim().length >= MIN_CHARS ? "text-muted-foreground" : "text-warning")}>
                        {value.trim().length}/{MIN_CHARS} min
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
          {open && (
            <div className="flex items-center gap-4">
              <Button
                size="lg"
                className="h-11 rounded-full bg-brand-gradient px-6 shadow-glow"
                disabled={!ready || submit.pending}
                onClick={async () => {
                  const r = await submit.run(eb);
                  if (r) {
                    state.setData(r);
                    setAnswers({});
                  }
                }}
              >
                {submit.pending && <Loader2 className="animate-spin" />} {submit.pending ? "Grading…" : "Submit answers"}
              </Button>
              <span className="text-xs text-muted-foreground">Attempt {eb.attempts + 1} of {eb.maxAttempts}</span>
            </div>
          )}
          <InlineError error={submit.error} />
        </div>
        <aside className="space-y-2">
          <p className="text-sm font-medium">Your change</p>
          <DiffView diff={eb.diff} maxHeight="40rem" />
        </aside>
      </div>
    </PageContainer>
  );
}
