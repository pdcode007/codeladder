"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, ClipboardCheck, ExternalLink, GraduationCap, Sparkles } from "lucide-react";
import type { Milestone, MentorDashboard } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { LevelBadge, SectionTitle, StatCard } from "@/components/shared/bits";
import { Async, EmptyState, InlineError, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Faculty guide / mentor dashboard: teams, AI weekly summaries, sign-offs. */
export default function MentorDashboardPage() {
  const state = useApi<MentorDashboard>("/api/mentor/dashboard");
  const sign = useMutation((id: string) => api<Milestone>(`/api/milestones/${id}`, { method: "PATCH", body: { signedOff: true } }));

  return (
    <PageContainer eyebrow="Faculty / Mentor" title={state.data ? `Hello, *${state.data.mentor.name}*` : "Your teams"} description="Five-line summaries of each team's week, and milestones waiting for your sign-off.">
      <Async state={state} loading={<LoadingState rows={4} />}>
        {(d) => (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Teams" value={d.teams.length} />
              <StatCard label="Students" value={d.teams.reduce((n, t) => n + t.members.length, 0)} />
              <StatCard label="Waiting for sign-off" value={d.pendingSignoffs.length} />
              <StatCard label="Avg progress" value={`${d.teams.length ? Math.round(d.teams.reduce((n, t) => n + t.progress, 0) / d.teams.length) : 0}%`} />
            </div>

            <section id="signoffs" className="scroll-mt-24">
              <SectionTitle>Sign-offs</SectionTitle>
              {d.pendingSignoffs.length === 0 ? (
                <EmptyState icon={ClipboardCheck} title="Nothing to sign off" body="When a team marks a milestone done, it shows up here." />
              ) : (
                <div className="space-y-2">
                  {d.pendingSignoffs.map((m) => (
                    <Card key={m.id}>
                      <CardContent className="flex flex-wrap items-center gap-3 p-4">
                        <ClipboardCheck className="size-5 text-warning" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{m.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {m.teamName} · due {shortDate(m.dueDate)}
                          </p>
                        </div>
                        {m.evidenceUrl && (
                          <a href={m.evidenceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                            Evidence <ExternalLink className="size-3" />
                          </a>
                        )}
                        <Button
                          size="sm"
                          className="bg-brand-gradient"
                          disabled={sign.pending}
                          onClick={async () => {
                            if (await sign.run(m.id)) state.setData((x) => x && { ...x, pendingSignoffs: x.pendingSignoffs.filter((p) => p.id !== m.id), teams: x.teams.map((t) => ({ ...t, milestones: t.milestones.map((y) => (y.id === m.id ? { ...y, signedOff: true } : y)) })) });
                          }}
                        >
                          <BadgeCheck /> Sign off
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                  <InlineError error={sign.error} />
                </div>
              )}
            </section>

            <section id="teams" className="scroll-mt-24">
              <SectionTitle>Teams & weekly summaries</SectionTitle>
              {d.teams.length === 0 ? (
                <EmptyState icon={GraduationCap} title="No teams assigned yet" body="Companies pick a faculty guide and a mentor when they create a project team." />
              ) : (
                <div id="summaries" className="grid scroll-mt-24 gap-4 lg:grid-cols-2">
                  {d.teams.map((t) => (
                    <Card key={t.id}>
                      <CardContent className="space-y-4 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-heading">{t.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {t.companyName} · {t.problemTitle}
                            </p>
                            <p className="mt-1 text-[11px] text-muted-foreground">You&apos;re the {t.facultyGuide.id === d.mentor.id ? "faculty guide" : "industry mentor"}</p>
                          </div>
                          <Link href={`/mentor/teams/${t.id}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                            Open <ArrowRight className="size-3.5" />
                          </Link>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div className="h-full bg-brand-gradient" style={{ width: `${t.progress}%` }} />
                        </div>
                        {t.weeklySummary ? (
                          <div className="rounded-xl bg-surface p-3">
                            <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Sparkles className="size-3.5 text-primary" /> Week of {shortDate(t.weeklySummary.weekOf)}
                            </p>
                            <ol className="space-y-1.5 text-sm">
                              {t.weeklySummary.lines.map((l, i) => (
                                <li key={i} className={cn(l.toLowerCase().startsWith("risk") && "text-warning")}>
                                  {l}
                                </li>
                              ))}
                            </ol>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">No summary yet this week.</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <section id="verified" className="scroll-mt-24">
              <SectionTitle>Your students</SectionTitle>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {d.teams.flatMap((t) =>
                  t.members.map((m) => (
                    <Link key={`${t.id}-${m.studentId}`} href={`/p/${m.username}`} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/40">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{m.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{m.topSkills.join(" · ")}</p>
                      </div>
                      <LevelBadge level={m.level} />
                    </Link>
                  )),
                )}
              </div>
            </section>
          </div>
        )}
      </Async>
    </PageContainer>
  );
}
