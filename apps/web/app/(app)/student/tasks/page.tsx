"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { BookOpen, Briefcase, Building2, CheckCircle2, Clock, Lock, Send, Users } from "lucide-react";
import type { Problem, ProblemType } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { GlassButton } from "@/components/liquid-glass";
import { DifficultyBadge, RungBadge } from "@/components/shared/bits";
import { Async, EmptyState, InlineError, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const PROPOSAL_MAX = 1500;
const TYPE_LABEL: Record<ProblemType, string> = { micro_task: "Micro-task", project: "Project" };

const STATUS_CHIP: Record<string, { label: string; cls: string }> = {
  pending: { label: "Applied", cls: "bg-info/15 text-info" },
  shortlisted: { label: "Shortlisted", cls: "bg-[color:var(--brand-sky)]/15 text-[color:var(--brand-sky)]" },
  accepted: { label: "Accepted", cls: "bg-success/15 text-success" },
  rejected: { label: "Not selected", cls: "bg-muted text-muted-foreground" },
};

/** F12: micro-tasks and projects — locked until your rung is high enough. */
export default function TasksPage() {
  return (
    <Suspense fallback={<div className="p-10"><LoadingState /></div>}>
      <Tasks />
    </Suspense>
  );
}

function Tasks() {
  const state = useApi<Problem[]>("/api/problems");
  const sp = useSearchParams();
  const router = useRouter();
  const openId = sp.get("open");
  const [tab, setTab] = useState<"all" | ProblemType | "mine">("all");
  const selected = state.data?.find((p) => p.id === openId) ?? null;

  const setOpen = (id: string | null) => router.replace(id ? `/student/tasks?open=${id}` : "/student/tasks", { scroll: false });

  return (
    <PageContainer
      eyebrow="Rungs 3–4"
      title="Micro-tasks & projects"
      description="Real problems from verified companies. Finish one, get rated, and your rating becomes proof on your profile."
      actions={
        <GlassButton asChild size="sm" material="tinted" className="bg-[#0b0b0c] text-white" icon={<BookOpen />} iconPosition="start">
          <Link href="/">Notebook view</Link>
        </GlassButton>
      }
    >
      <div className="mb-5 flex flex-wrap gap-2">
        {(["all", "micro_task", "project", "mine"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("rounded-full border px-3 py-1 text-xs", tab === t ? "border-primary/60 bg-primary/10" : "border-border text-muted-foreground hover:text-foreground")}>
            {t === "all" ? "All" : t === "mine" ? "My applications" : TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      <Async state={state} isEmpty={(d) => d.length === 0} empty={<EmptyState icon={Briefcase} title="No open problems right now" body="Companies post new ones every week. Keep climbing — replays and merged PRs raise your rung." />}>
        {(problems) => {
          const shown = problems.filter((p) => (tab === "all" ? true : tab === "mine" ? p.applied : p.type === tab));
          if (!shown.length) return <EmptyState title={tab === "mine" ? "You haven't applied to anything yet" : "Nothing here"} />;
          return (
            <div className="grid gap-4 lg:grid-cols-2">
              {shown.map((p) => (
                <button key={p.id} onClick={() => setOpen(p.id)} className="text-left">
                  <Card className={cn("h-full transition-all hover:border-primary/40", p.locked && "opacity-70")}>
                    <CardContent className="flex h-full flex-col gap-3 p-5">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Building2 className="size-3.5" /> {p.companyName}
                        <span className="ml-auto flex items-center gap-1.5">
                          <Badge variant="outline">{TYPE_LABEL[p.type]}</Badge>
                          <DifficultyBadge difficulty={p.difficulty} />
                        </span>
                      </div>
                      <p className="font-medium leading-snug">{p.title}</p>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{p.card.summary}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.card.skills.slice(0, 5).map((s) => (
                          <Badge key={s.name} variant="outline" className="text-[11px]">
                            {s.name}
                          </Badge>
                        ))}
                      </div>
                      <div className="mt-auto flex items-center gap-3 pt-2 text-xs text-muted-foreground">
                        {p.locked ? (
                          <span className="flex items-center gap-1 text-warning">
                            <Lock className="size-3.5" /> Needs Rung {p.minRung}
                          </span>
                        ) : (
                          <RungBadge rung={p.minRung} />
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" /> {p.card.timeline}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="size-3.5" /> {p.applicantsCount}
                        </span>
                        {p.applicationStatus && <Badge className={cn("ml-auto", STATUS_CHIP[p.applicationStatus].cls)}>{p.submissionId ? "Submitted" : STATUS_CHIP[p.applicationStatus].label}</Badge>}
                      </div>
                    </CardContent>
                  </Card>
                </button>
              ))}
            </div>
          );
        }}
      </Async>
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setOpen(null)}>
        {selected && <ProblemDialog problem={selected} onChanged={state.reload} />}
      </Dialog>
    </PageContainer>
  );
}

function ProblemDialog({ problem: p, onChanged }: { problem: Problem; onChanged: () => void }) {
  const [proposal, setProposal] = useState("");
  const [summary, setSummary] = useState("");
  const [prUrl, setPrUrl] = useState("");
  const apply = useMutation(() => api(`/api/problems/${p.id}/apply`, { body: { proposal } }));
  const submit = useMutation(() => api<{ submissionId: string }>(`/api/problems/${p.id}/submit`, { body: { summary, prUrl } }));

  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Building2 className="size-3.5" /> {p.companyName} · {TYPE_LABEL[p.type]} · <DifficultyBadge difficulty={p.difficulty} />
        </p>
        <DialogTitle className="text-lg leading-snug">{p.title}</DialogTitle>
        <DialogDescription>{p.card.summary}</DialogDescription>
      </DialogHeader>

      <div className="space-y-4 text-sm">
        <div>
          <p className="mb-1.5 font-medium">Deliverables</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            {p.card.deliverables.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Data available</p>
            <p className="mt-0.5">{p.card.dataAvailable}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Timeline</p>
            <p className="mt-0.5">{p.card.timeline}</p>
          </div>
        </div>
        <div>
          <p className="mb-1.5 font-medium">Skills</p>
          <div className="flex flex-wrap gap-1.5">
            {p.card.skills.map((s) => (
              <Badge key={s.name} variant="outline" className={cn(s.weight >= 0.7 && "border-primary/50 text-primary")}>
                {s.name}
              </Badge>
            ))}
          </div>
        </div>

        {p.locked ? (
          <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">
            <Lock className="mt-0.5 size-4 shrink-0 text-warning" />
            <div>
              <p className="font-medium">Unlocks at Rung {p.minRung}</p>
              <p className="text-muted-foreground">Close your gaps to get there.</p>
              <Link href="/student/skills" className="mt-1 inline-block text-primary hover:underline">See what you need →</Link>
            </div>
          </div>
        ) : p.submissionId ? (
          <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 p-4">
            <CheckCircle2 className="size-5 text-success" />
            <p>Work submitted. {p.companyName} will rate it — you&apos;ll get a notification.</p>
          </div>
        ) : p.applicationStatus === "accepted" ? (
          <form
            className="space-y-3 rounded-xl border border-success/30 p-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await submit.run()) onChanged();
            }}
          >
            <p className="font-medium text-success">You&apos;re accepted — submit your work when it&apos;s ready.</p>
            <Input value={prUrl} onChange={(e) => setPrUrl(e.target.value)} placeholder="https://github.com/owner/repo/pull/123" aria-label="Pull request link" />
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} placeholder="What did you change, and how did you test it?" aria-label="Summary of your work" className="w-full rounded-lg border border-border bg-surface p-3 outline-none focus:border-primary/50" />
            <Button type="submit" disabled={submit.pending} className="bg-brand-gradient">
              <Send /> {submit.pending ? "Submitting…" : "Submit work"}
            </Button>
            <InlineError error={submit.error} />
          </form>
        ) : p.applied ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="font-medium">{p.applicationStatus ? STATUS_CHIP[p.applicationStatus].label : "Applied"}</p>
            <p className="text-muted-foreground">{p.applicationStatus === "rejected" ? "They picked someone else this time. Keep going — your profile keeps growing." : "The company sees your proposal and verified skills. We'll notify you when they decide."}</p>
          </div>
        ) : p.status !== "open" ? (
          <p className="rounded-xl border border-border p-4 text-muted-foreground">This one isn&apos;t taking applications any more.</p>
        ) : (
          <form
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await apply.run()) onChanged();
            }}
          >
            <label htmlFor="proposal" className="font-medium">
              Your proposal
            </label>
            <textarea
              id="proposal"
              value={proposal}
              onChange={(e) => setProposal(e.target.value.slice(0, PROPOSAL_MAX))}
              rows={6}
              placeholder="How would you approach it? Mention relevant proof (replays, PRs) and a rough plan."
              className="w-full rounded-lg border border-border bg-surface p-3 outline-none focus:border-primary/50"
            />
            <div className="flex items-center justify-between">
              <span className={cn("font-mono text-[11px]", proposal.length > PROPOSAL_MAX - 100 ? "text-warning" : "text-muted-foreground")}>
                {proposal.length}/{PROPOSAL_MAX}
              </span>
              <Button type="submit" disabled={apply.pending || proposal.trim().length < 40} className="bg-brand-gradient">
                <Send /> {apply.pending ? "Sending…" : "Apply"}
              </Button>
            </div>
            <InlineError error={apply.error} />
          </form>
        )}
        {p.type === "project" && !p.locked && <p className="text-xs text-muted-foreground">Projects are done in teams of 3–4. The company forms balanced teams from applicants and assigns a faculty guide and an industry mentor.</p>}
      </div>
    </DialogContent>
  );
}
