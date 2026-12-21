"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { AlertTriangle, Check, Loader2, Sparkles, Star, Users } from "lucide-react";
import type { Applicant, ApplicantsResponse, Team } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { DifficultyBadge, MatchMeter, RungBadge } from "@/components/shared/bits";
import { Async, EmptyState, InlineError, LoadingState } from "@/components/shared/states";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Suggestion {
  teams: { members: { id: string; name: string; username: string; level: string }[]; coverage: number; missingSkills: string[]; flags: string[] }[];
  unassigned: string[];
  mentors: { facultyGuide: { id: string; name: string; reason: string } | null; mentor: { id: string; name: string; reason: string } | null };
}

/** F13 ranked applicants (+ F15/F16 team and mentor suggestions for projects). */
export default function ApplicantsPage({ params }: PageProps<"/company/problems/[id]">) {
  const { id } = use(params);
  const state = useApi<ApplicantsResponse>(`/api/problems/${id}/applicants`);
  const [filter, setFilter] = useState<"all" | "shortlisted">("all");

  const act = useMutation((kind: "shortlist" | "accept", appId: string) => api(`/api/applications/${appId}/${kind}`, { method: "POST" }));

  return (
    <PageContainer eyebrow="Applicants" title={state.data?.problem.title ?? "Applicants"} description="Ranked by verified skills, how well the proposal fits, difficulty match and past ratings. Every score comes with reasons.">
      <Async state={state} loading={<LoadingState rows={5} />}>
        {({ problem, applicants }) => {
          const shown = applicants.filter((a) => filter === "all" || a.status === "shortlisted" || a.status === "accepted");
          const accepted = applicants.find((a) => a.status === "accepted");
          return (
            <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
              <section className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <DifficultyBadge difficulty={problem.difficulty} />
                  <Badge variant="outline">{problem.type === "project" ? "Project" : "Micro-task"}</Badge>
                  <span className="text-muted-foreground">{applicants.length} applicants</span>
                  <span className="ml-auto flex gap-1">
                    {(["all", "shortlisted"] as const).map((f) => (
                      <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full border px-3 py-1 text-xs", filter === f ? "border-primary/60 bg-primary/10" : "border-border text-muted-foreground")}>
                        {f === "all" ? "All" : "Shortlist"}
                      </button>
                    ))}
                  </span>
                </div>
                {accepted && (
                  <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/5 p-3 text-sm">
                    <Check className="size-4 text-success" /> {accepted.student.name} is working on this. Others were notified.
                  </div>
                )}
                <InlineError error={act.error} />
                {shown.length === 0 ? (
                  <EmptyState icon={Users} title={applicants.length ? "Nobody shortlisted yet" : "No applicants yet"} body={applicants.length ? "Use “Shortlist” on the people you like." : "Students on the right rung will see it in their task list."} />
                ) : (
                  shown.map((a, i) => (
                    <ApplicantCard
                      key={a.applicationId}
                      a={a}
                      rank={applicants.indexOf(a) + 1}
                      top={i === 0 && filter === "all"}
                      canAccept={problem.type === "micro_task" && problem.status === "open"}
                      pending={act.pending}
                      onAct={async (kind) => {
                        if (kind === "accept" && !window.confirm(`Accept ${a.student.name}? Other applicants will be told this one is taken.`)) return;
                        if (await act.run(kind, a.applicationId)) state.reload();
                      }}
                    />
                  ))
                )}
              </section>
              <aside className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Task card</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">{problem.card.summary}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {problem.card.skills.map((s) => (
                        <Badge key={s.name} variant="outline" className={cn(s.weight >= 0.7 && "border-primary/50 text-primary")}>
                          {s.name}
                        </Badge>
                      ))}
                    </div>
                    <Link href={`/company/new?edit=${problem.id}`} className="text-xs text-primary hover:underline">
                      Edit card →
                    </Link>
                  </CardContent>
                </Card>
                {problem.type === "project" && <TeamBuilder problemId={problem.id} />}
              </aside>
            </div>
          );
        }}
      </Async>
    </PageContainer>
  );
}

function ApplicantCard({ a, rank, top, canAccept, pending, onAct }: { a: Applicant; rank: number; top: boolean; canAccept: boolean; pending: boolean; onAct: (k: "shortlist" | "accept") => void }) {
  return (
    <Card className={cn(top && "border-primary/40 shadow-glow", a.status === "rejected" && "opacity-60")}>
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs text-muted-foreground">#{rank}</span>
          <Avatar className="size-9">
            <AvatarFallback className="bg-surface-raised text-xs">{initials(a.student.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <Link href={`/p/${a.student.username}`} target="_blank" className="font-medium hover:underline">
              {a.student.name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {a.student.college} · Year {a.student.year} {a.student.branch}
            </p>
          </div>
          <RungBadge rung={a.student.currentRung} />
          {a.pastRating !== null && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="size-3.5 fill-primary text-primary" /> {a.pastRating.toFixed(1)}
            </span>
          )}
          <MatchMeter value={a.matchScore} className="ml-auto" />
        </div>
        <ul className="flex flex-wrap gap-2 text-xs">
          {a.reasons.map((r) => (
            <li key={r} className="rounded-full bg-surface px-2.5 py-1 text-muted-foreground">
              {r}
            </li>
          ))}
        </ul>
        <p className="text-sm text-foreground/90">{a.proposal}</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {a.verifiedSkills.map((s) => (
            <Badge key={s} className="bg-success/15 text-success">
              <Check /> {s}
            </Badge>
          ))}
          <span className="ml-auto flex gap-2">
            {a.status === "accepted" ? (
              <Badge className="bg-success/15 text-success">Accepted</Badge>
            ) : a.status === "rejected" ? (
              <Badge variant="outline">Not selected</Badge>
            ) : (
              <>
                <Button variant={a.status === "shortlisted" ? "secondary" : "outline"} size="sm" disabled={pending} onClick={() => onAct("shortlist")}>
                  {a.status === "shortlisted" ? "Shortlisted ✓" : "Shortlist"}
                </Button>
                {canAccept && (
                  <Button size="sm" className="bg-brand-gradient" disabled={pending} onClick={() => onAct("accept")}>
                    Accept
                  </Button>
                )}
              </>
            )}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function TeamBuilder({ problemId }: { problemId: string }) {
  const router = useRouter();
  const [sug, setSug] = useState<Suggestion | null>(null);
  const [name, setName] = useState("Team 1");
  const suggest = useMutation(() => api<Suggestion>(`/api/problems/${problemId}/team-suggestions`, { method: "POST" }));
  const create = useMutation((memberIds: string[]) =>
    api<Team>("/api/teams", { body: { problemId, name, memberIds, facultyGuideId: sug?.mentors.facultyGuide?.id ?? null, mentorId: sug?.mentors.mentor?.id ?? null } }),
  );

  return (
    <Card className="border-brand-sky/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Sparkles className="size-4 text-[color:var(--brand-sky)]" /> Team suggestions
        </CardTitle>
        <p className="text-xs text-muted-foreground">Balanced teams of 3–4: covers the skills, mixes levels, and matches hours. Plus a faculty guide and an industry mentor with room.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {!sug && (
          <Button className="w-full" variant="outline" disabled={suggest.pending} onClick={async () => setSug((await suggest.run()) ?? null)}>
            {suggest.pending ? <Loader2 className="animate-spin" /> : <Users />} Suggest teams
          </Button>
        )}
        <InlineError error={suggest.error ?? create.error} />
        {sug?.teams.map((t, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Option {i + 1}</span>
              <span className="font-mono text-muted-foreground">{t.coverage}% skills covered</span>
            </div>
            <ul className="space-y-1 text-sm">
              {t.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between">
                  {m.name} <span className="text-[11px] text-muted-foreground">{m.level}</span>
                </li>
              ))}
            </ul>
            {t.missingSkills.length > 0 && <p className="text-[11px] text-warning">Missing: {t.missingSkills.join(", ")}</p>}
            {t.flags.map((f) => (
              <p key={f} className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <AlertTriangle className="size-3" /> {f}
              </p>
            ))}
            <div className="flex gap-2 pt-1">
              <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Team name" className="h-8 text-xs" />
              <Button
                size="sm"
                className="bg-brand-gradient"
                disabled={create.pending}
                onClick={async () => {
                  const team = await create.run(t.members.map((m) => m.id));
                  if (team) router.push(`/company/teams/${team.id}`);
                }}
              >
                Create
              </Button>
            </div>
          </div>
        ))}
        {sug && (
          <div className="space-y-2 text-xs">
            {[
              ["Faculty guide", sug.mentors.facultyGuide],
              ["Industry mentor", sug.mentors.mentor],
            ].map(([label, m]) => {
              const mm = m as Suggestion["mentors"]["mentor"];
              return (
                <div key={label as string} className="rounded-lg bg-surface p-2.5">
                  <p className="text-muted-foreground">{label as string}</p>
                  <p className="font-medium text-foreground">{mm?.name ?? "No one with room right now"}</p>
                  {mm && <p className="text-muted-foreground">{mm.reason}</p>}
                </div>
              );
            })}
            {sug.unassigned.length > 0 && <p className="text-muted-foreground">Not placed: {sug.unassigned.join(", ")}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
