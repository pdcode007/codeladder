"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, GitPullRequest, History, MessageSquareText, Star, Users } from "lucide-react";
import type { Activity, GapsResponse, MeResponse } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { useUserWorkspace } from "@/components/layout/user-workspace-provider";
import { GlassButton } from "@/components/liquid-glass";
import { Ladder, LevelBadge, SectionTitle, StatCard } from "@/components/shared/bits";
import { Async, EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { Card, CardContent } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { RUNG_NAMES, timeAgo } from "@/lib/format";

const ACTIVITY_ICON: Record<Activity["kind"], React.ComponentType<{ className?: string }>> = {
  lesson: BookOpen,
  replay: History,
  pr: GitPullRequest,
  explain_back: MessageSquareText,
  rating: Star,
  application: Users,
  milestone: Users,
};

/** Student dashboard: ladder, next step, top 3 gaps, recent activity. */
export default function StudentDashboard() {
  const me = useApi<MeResponse>("/api/me");
  const gaps = useApi<GapsResponse>("/api/me/gaps");
  const { profile } = useUserWorkspace();

  const greetingName = profile.onboarded
    ? profile.username
    : me.data?.student?.name.split(" ")[0] ?? null;

  return (
    <PageContainer
      eyebrow="Field Dashboard"
      title={greetingName ? `Hey, ${greetingName}.` : "Your dashboard"}
      description="Where you are on the ladder, your company notebooks, and the one thing to do next."
      actions={
        <GlassButton asChild size="sm" material="tinted" className="bg-[#0b0b0c] text-white" icon={<BookOpen />} iconPosition="start">
          <Link href="/">Open notebooks</Link>
        </GlassButton>
      }
    >
      <Async state={me} loading={<LoadingState rows={4} />}>
        {(data) =>
          !data.student ? (
            <EmptyState
              title="Finish onboarding first"
              body="Answer 3 questions and take the 10-minute skill check to get your rung."
              action={
                <GlassButton asChild>
                  <Link href="/onboarding">Start</Link>
                </GlassButton>
              }
            />
          ) : (
            <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
              <div className="space-y-6">
                {data.nextStep && (
                  <Card className="relative overflow-hidden border-primary/35 shadow-glow">
                    <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/15 blur-3xl" />
                    <CardContent className="relative flex flex-wrap items-center justify-between gap-6 p-6">
                      <div className="max-w-xl">
                        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
                          Your next step · Rung {data.nextStep.rung}
                        </p>
                        <h2 className="mt-2 text-2xl">{data.nextStep.title}</h2>
                        <p className="mt-2 text-sm text-muted-foreground">{data.nextStep.description}</p>
                      </div>
                      <GlassButton
                        asChild
                        size="lg"
                        material="tinted"
                        className="bg-[#0b0b0c] text-white"
                        icon={<ArrowRight />}
                      >
                        <Link href={data.nextStep.href}>{data.nextStep.cta}</Link>
                      </GlassButton>
                    </CardContent>
                  </Card>
                )}

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard label="Verified skills" value={data.stats.verifiedSkills} />
                  <StatCard label="Merged PRs" value={data.stats.mergedPrs} />
                  <StatCard label="Replays passed" value={data.stats.replaysPassed} />
                  <StatCard label="Company ratings" value={data.stats.companyRatings} />
                </div>

                <section>
                  <SectionTitle
                    action={
                      <Link href="/student/skills" className="text-xs text-primary hover:underline">
                        All skills &amp; gaps →
                      </Link>
                    }
                  >
                    Top gaps for Rung {gaps.data?.nextRung ?? data.student.currentRung + 1}
                  </SectionTitle>
                  {gaps.error ? (
                    <ErrorState error={gaps.error} onRetry={gaps.reload} />
                  ) : !gaps.data ? (
                    <LoadingState rows={3} />
                  ) : gaps.data.gaps.length === 0 ? (
                    <EmptyState title="No gaps right now" body="You have every skill the next rung asks for. Go apply!" />
                  ) : (
                    <div className="grid gap-3 md:grid-cols-3">
                      {gaps.data.gaps.slice(0, 3).map((g) => (
                        <Card key={g.skillId} className="flex flex-col">
                          <CardContent className="flex flex-1 flex-col gap-2 p-4">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-medium">{g.name}</p>
                              {g.currentLevel ? (
                                <LevelBadge level={g.currentLevel} />
                              ) : (
                                <span className="text-[11px] text-muted-foreground">Not started</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">Needed for {g.neededFor}</p>
                            <Link
                              href={g.action.href}
                              className="mt-auto inline-flex items-center gap-1 pt-2 text-sm text-primary hover:underline"
                            >
                              {g.action.title} <ArrowRight className="size-3.5" />
                            </Link>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <SectionTitle>Recent activity</SectionTitle>
                  {data.recentActivity.length === 0 ? (
                    <EmptyState title="Nothing yet" body="Your lessons, replays, PRs and ratings will show up here." />
                  ) : (
                    <Card>
                      <CardContent className="divide-y divide-border p-0">
                        {data.recentActivity.map((a) => {
                          const Icon = ACTIVITY_ICON[a.kind];
                          const body = (
                            <div className="flex items-start gap-3 px-4 py-3">
                              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent text-primary">
                                <Icon className="size-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium">{a.title}</p>
                                <p className="text-xs text-muted-foreground">{a.detail}</p>
                              </div>
                              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                {timeAgo(a.createdAt)}
                              </span>
                            </div>
                          );
                          return a.href ? (
                            <Link key={a.id} href={a.href} className="block hover:bg-muted/40">
                              {body}
                            </Link>
                          ) : (
                            <div key={a.id}>{body}</div>
                          );
                        })}
                      </CardContent>
                    </Card>
                  )}
                </section>
              </div>

              <aside className="space-y-4">
                <Card>
                  <CardContent className="p-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                      Your ladder
                    </p>
                    <p className="mt-1 font-heading text-lg">
                      Rung {data.student.currentRung} · {RUNG_NAMES[data.student.currentRung]}
                    </p>
                    <div className="mt-4">
                      <Ladder current={data.student.currentRung} />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="space-y-2 p-5 text-sm">
                    <p className="font-heading text-base">Your profile</p>
                    <p className="text-muted-foreground">Every verified skill links to its proof.</p>
                    <Link
                      href={`/p/${data.student.username}`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      View public profile <ArrowRight className="size-3.5" />
                    </Link>
                  </CardContent>
                </Card>
              </aside>
            </div>
          )
        }
      </Async>
    </PageContainer>
  );
}
