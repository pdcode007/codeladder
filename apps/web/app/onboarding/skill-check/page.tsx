"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Clock, ExternalLink, Trophy } from "lucide-react";
import type { SkillCheckResult, SkillCheckTask } from "@codeladder/types";
import { useSession } from "@/components/layout/session-provider";
import { RungBadge } from "@/components/shared/bits";
import { Async, InlineError } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { RUNG_NAMES } from "@/lib/format";
import { cn } from "@/lib/utils";

type Check = SkillCheckTask & { startedAt: string; completed: boolean };

function useCountdown(startedAt: string | undefined, minutes: number | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!startedAt || !minutes) return { left: 0, label: "--:--" };
  const left = Math.max(0, new Date(startedAt).getTime() + minutes * 60_000 - now);
  const m = Math.floor(left / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  return { left, label: `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` };
}

/** F2 + F3: the 10-minute GitHub skill check and the placement result. */
export default function SkillCheckPage() {
  const state = useApi<Check>("/api/skill-check");
  const { mocks } = useSession();
  const [result, setResult] = useState<SkillCheckResult | null>(null);
  const timer = useCountdown(state.data?.startedAt, state.data?.timeLimitMinutes);
  const submit = useMutation(() => api<SkillCheckResult>("/api/skill-check/submit", { method: "POST" }));
  const step = useMutation((id: string) => api<SkillCheckTask>("/api/skill-check/step", { body: { stepId: id } }));
  const { reload } = state;

  // Real mode: steps arrive from the GitHub webhook, so poll while the check is open.
  useEffect(() => {
    if (mocks || result) return;
    const t = setInterval(reload, 5000);
    return () => clearInterval(t);
  }, [mocks, result, reload]);

  if (result) return <ResultCard result={result} />;

  return (
    <div className="pt-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Skill check</p>
      <Async state={state}>
        {(check) => {
          const done = check.steps.filter((s) => s.done).length;
          return (
            <>
              <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
                <h1 className="max-w-xl text-3xl font-semibold leading-tight">{check.title}</h1>
                <div className={cn("flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-lg tabular-nums", timer.left < 120_000 ? "border-destructive/50 text-destructive" : "border-border")}>
                  <Clock className="size-4" /> {timer.label}
                </div>
              </div>
              <p className="mt-4 max-w-2xl text-muted-foreground">{check.instructions}</p>
              <a href={check.repoUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "mt-5 gap-1.5 rounded-full")}>
                Open the practice repo <ExternalLink className="size-3.5" />
              </a>

              <Card className="mt-8">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="font-heading text-sm">Checklist</CardTitle>
                  <span className="font-mono text-xs text-muted-foreground">
                    {done}/{check.steps.length} done
                  </span>
                </CardHeader>
                <CardContent>
                  <ol className="space-y-2">
                    {check.steps.map((s) => (
                      <li key={s.id} className={cn("flex items-start gap-3 rounded-xl border p-3", s.done ? "border-success/30 bg-success/5" : "border-border")}>
                        {s.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{s.label}</p>
                          <p className="text-xs text-muted-foreground">{s.hint}</p>
                        </div>
                        {s.done && s.seconds ? <span className="font-mono text-xs text-muted-foreground">{Math.round(s.seconds / 60) || "<1"} min</span> : null}
                        {mocks && !s.done && (
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={step.pending}
                            onClick={async () => {
                              const t = await step.run(s.id);
                              if (t) state.setData((c) => (c ? { ...c, steps: t.steps } : c));
                            }}
                          >
                            Mark done (demo)
                          </Button>
                        )}
                      </li>
                    ))}
                  </ol>
                  {!mocks && <p className="mt-4 text-xs text-muted-foreground">Steps tick automatically when GitHub tells us — this page checks every 5 seconds.</p>}
                </CardContent>
              </Card>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Button
                  size="lg"
                  className="h-11 rounded-full bg-brand-gradient px-6 shadow-glow"
                  disabled={submit.pending}
                  onClick={async () => {
                    const r = await submit.run();
                    if (r) setResult(r);
                  }}
                >
                  {submit.pending ? "Working out your rung…" : done === check.steps.length ? "See my rung" : "I'm done — place me"}
                </Button>
                <span className="text-sm text-muted-foreground">Unfinished steps are fine — they just mean you start lower.</span>
              </div>
              <div className="mt-3">
                <InlineError error={submit.error ?? step.error} />
              </div>
            </>
          );
        }}
      </Async>
    </div>
  );
}

function ResultCard({ result }: { result: SkillCheckResult }) {
  return (
    <div className="pt-6">
      <Card className="overflow-hidden border-primary/40 shadow-glow">
        <div className="bg-brand-gradient px-6 py-8 text-white">
          <Trophy className="size-8" />
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.2em] opacity-80">You start on</p>
          <h1 className="mt-1 text-4xl font-semibold">Rung {result.overallRung}</h1>
          <p className="mt-1 text-lg opacity-90">{RUNG_NAMES[result.overallRung]}</p>
          <p className="mt-3 text-sm opacity-80">Finished in {Math.max(1, Math.round(result.totalSeconds / 60))} minutes.</p>
        </div>
        <CardContent className="space-y-3 p-6">
          <p className="text-sm text-muted-foreground">Your rung per skill group — you can climb each one separately:</p>
          {result.placements.map((p) => (
            <div key={p.group} className="flex items-start justify-between gap-4 rounded-xl border border-border p-3">
              <div>
                <p className="text-sm font-medium">{p.group}</p>
                <p className="text-xs text-muted-foreground">{p.reason}</p>
              </div>
              <RungBadge rung={p.rung} />
            </div>
          ))}
          <Link href="/student" className={cn(buttonVariants({ size: "lg" }), "mt-4 h-11 w-full rounded-full bg-brand-gradient shadow-glow")}>
            Go to my dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
