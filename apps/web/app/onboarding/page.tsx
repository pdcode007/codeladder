"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import type { OnboardingAnswers } from "@codeladder/types";
import { InlineError } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const QUESTIONS: { key: keyof OnboardingAnswers; q: string; yesHint: string; noHint: string }[] = [
  { key: "newToGit", q: "Are you new to Git and GitHub?", yesHint: "We'll start gently.", noHint: "You've used Git before." },
  { key: "contributedOpenSource", q: "Have you contributed to an open-source project before?", yesHint: "A merged PR somewhere else counts.", noHint: "No worries — Replay mode is made for this." },
  { key: "industryProjects", q: "Have you worked on an industry project (internship, freelance, startup)?", yesHint: "We'll check this with real tasks.", noHint: "Company micro-tasks are Rung 3." },
];

/** F2 step 1: three quick questions that pick the skill-check variant. */
export default function OnboardingPage() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Partial<OnboardingAnswers>>({});
  const save = useMutation((a: OnboardingAnswers) => api<{ variant: string }>("/api/onboarding", { body: a }));

  async function answer(value: boolean) {
    const next = { ...answers, [QUESTIONS[i].key]: value };
    setAnswers(next);
    if (i < QUESTIONS.length - 1) {
      setI(i + 1);
      return;
    }
    const res = await save.run(next as OnboardingAnswers);
    if (res) router.push("/onboarding/skill-check");
  }

  const q = QUESTIONS[i];
  return (
    <div className="pt-10">
      <div className="mb-10 flex items-center gap-2" aria-label={`Question ${i + 1} of ${QUESTIONS.length}`}>
        {QUESTIONS.map((_, k) => (
          <span key={k} className={cn("h-1.5 rounded-full transition-all", k === i ? "w-10 bg-brand-gradient" : k < i ? "w-6 bg-primary/60" : "w-6 bg-muted")} />
        ))}
        <span className="ml-3 font-mono text-xs text-muted-foreground">
          {i + 1} / {QUESTIONS.length}
        </span>
      </div>

      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Let&apos;s find your rung</p>
      <h1 className="mt-3 text-3xl font-semibold leading-tight md:text-4xl">{q.q}</h1>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[true, false].map((v) => {
          const chosen = answers[q.key] === v;
          return (
            <button
              key={String(v)}
              type="button"
              disabled={save.pending}
              onClick={() => answer(v)}
              className={cn(
                "group flex items-start gap-4 rounded-2xl border bg-card p-5 text-left transition-all hover:border-primary/50 hover:shadow-glow focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60",
                chosen ? "border-primary/60" : "border-border",
              )}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", v ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                {v ? <Check className="size-4" /> : <X className="size-4" />}
              </span>
              <span>
                <span className="block font-heading text-base">{v ? "Yes" : "No"}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{v ? q.yesHint : q.noHint}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <Button variant="ghost" disabled={i === 0 || save.pending} onClick={() => setI(i - 1)}>
          <ArrowLeft /> Back
        </Button>
        {save.pending && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            Preparing your skill check… <ArrowRight className="size-4 animate-pulse" />
          </span>
        )}
      </div>
      <div className="mt-4">
        <InlineError error={save.error} />
      </div>
    </div>
  );
}
