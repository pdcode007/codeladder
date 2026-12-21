"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { SKILL_GROUPS, type GapsResponse, type StudentSkill } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { LevelBadge, RungBadge, SectionTitle, VerifiedDot } from "@/components/shared/bits";
import { Async, EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";

const ACTION_LABEL = { lesson: "Lesson", replay: "Replay", issue: "Live issue", task: "Micro-task" } as const;

/** F9: skills by group, gaps for the next rung with one action each, and "what if" unlocks. */
export default function SkillsPage() {
  const skills = useApi<StudentSkill[]>("/api/me/skills");
  const gaps = useApi<GapsResponse>("/api/me/gaps");

  return (
    <PageContainer eyebrow="Proof" title="Skills & *gaps*" description="Verified skills are backed by a replay, merged PR, explain-back or company rating. Gaps show what the next rung needs — and the quickest way to close each one.">
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <section>
          <Async state={skills} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No skills yet" body="Take the skill check, then try a replay — your first skill shows up here." />}>
            {(list) => (
              <div className="space-y-6">
                {SKILL_GROUPS.map((group) => {
                  const inGroup = list.filter((s) => s.group === group);
                  if (!inGroup.length) return null;
                  return (
                    <div key={group}>
                      <SectionTitle>{group}</SectionTitle>
                      <div className="grid gap-3 md:grid-cols-2">
                        {inGroup.map((s) => (
                          <Card key={s.skillId}>
                            <CardContent className="flex items-center gap-3 p-4">
                              <div className="min-w-0 flex-1">
                                <p className="font-medium">{s.name}</p>
                                <div className="mt-1 flex items-center gap-3">
                                  <VerifiedDot verified={s.verified} />
                                  <span className="text-[11px] text-muted-foreground">
                                    {s.evidenceCount} proof{s.evidenceCount === 1 ? "" : "s"}
                                  </span>
                                </div>
                              </div>
                              <RungBadge rung={s.rung} />
                              <LevelBadge level={s.level} />
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Async>
        </section>

        <aside className="space-y-6">
          {gaps.error ? (
            <ErrorState error={gaps.error} onRetry={gaps.reload} />
          ) : !gaps.data ? (
            <LoadingState rows={3} />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">
                    Gaps for Rung {gaps.data.nextRung}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {gaps.data.gaps.length === 0 && <p className="text-sm text-muted-foreground">No gaps — you meet everything Rung {gaps.data.nextRung} asks for.</p>}
                  {gaps.data.gaps.map((g) => (
                    <div key={g.skillId} className="rounded-xl border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{g.name}</p>
                        {g.currentLevel ? <LevelBadge level={g.currentLevel} /> : <span className="text-[11px] text-muted-foreground">Missing</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">Needed for {g.neededFor}</p>
                      <Link href={g.action.href} className="mt-2 flex items-center gap-1.5 text-sm text-primary hover:underline">
                        <Badge variant="outline" className="text-[10px]">{ACTION_LABEL[g.action.kind]}</Badge>
                        <span className="truncate">{g.action.title}</span>
                        <ArrowRight className="size-3.5 shrink-0" />
                      </Link>
                    </div>
                  ))}
                </CardContent>
              </Card>
              {gaps.data.whatIf.length > 0 && (
                <Card className="border-brand-sky/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Sparkles className="size-4 text-[color:var(--brand-sky)]" /> What if…
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {gaps.data.whatIf.map((w) => (
                      <div key={w.skill} className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-sm">
                        <span>{w.label}</span>
                        <span className="shrink-0 font-mono text-xs text-[color:var(--brand-sky)]">+{w.unlocks}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}
