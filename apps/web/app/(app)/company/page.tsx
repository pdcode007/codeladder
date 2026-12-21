"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, FilePlus2, Star, Users } from "lucide-react";
import type { CompanyDashboard, ProblemStatus } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { DifficultyBadge, SectionTitle, StatCard } from "@/components/shared/bits";
import { Async, EmptyState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi } from "@/hooks/use-api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS: Record<ProblemStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-muted text-muted-foreground" },
  open: { label: "Open", cls: "bg-success/15 text-success" },
  in_progress: { label: "In progress", cls: "bg-info/15 text-info" },
  review: { label: "Needs rating", cls: "bg-warning/15 text-warning" },
  closed: { label: "Closed", cls: "bg-muted text-muted-foreground" },
};

/** Company dashboard: problems, applicants, active teams and work waiting for a rating. */
export default function CompanyDashboardPage() {
  const state = useApi<CompanyDashboard>("/api/company/dashboard");
  return (
    <PageContainer
      eyebrow="Company"
      title={state.data ? `Welcome back, *${state.data.company.name}*` : "Company *dashboard*"}
      description="Post problems, pick students by verified skills, and rate their work."
      actions={
        <Link href="/company/new" className={cn(buttonVariants({ size: "lg" }), "h-10 gap-2 rounded-full bg-brand-gradient px-5")}>
          <FilePlus2 className="size-4" /> Post a problem
        </Link>
      }
    >
      <Async state={state} loading={<LoadingState rows={4} />}>
        {(d) => (
          <div className="space-y-8">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {d.company.verified && (
                <Badge className="bg-success/15 text-success">
                  <BadgeCheck /> Verified company
                </Badge>
              )}
              <span>{d.company.domain}</span>·<span className="truncate">{d.company.about}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Open problems" value={d.stats.openProblems} />
              <StatCard label="Applicants" value={d.stats.totalApplicants} />
              <StatCard label="Active teams" value={d.stats.activeTeams} />
              <StatCard label="Avg rating given" value={d.stats.avgRating ? d.stats.avgRating.toFixed(1) : "—"} />
            </div>

            {d.pendingReviews.length > 0 && (
              <section id="reviews" className="scroll-mt-24">
                <SectionTitle>Waiting for your rating</SectionTitle>
                <div className="grid gap-3 md:grid-cols-2">
                  {d.pendingReviews.map((r) => (
                    <Link key={r.id} href={`/company/review/${r.id}`}>
                      <Card className="border-warning/30 transition-colors hover:border-warning/60">
                        <CardContent className="flex items-center gap-3 p-4">
                          <Star className="size-5 text-warning" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{r.problemTitle}</p>
                            <p className="text-xs text-muted-foreground">
                              {r.studentName} · submitted {timeAgo(r.submittedAt)}
                            </p>
                          </div>
                          <ArrowRight className="size-4 text-muted-foreground" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section id="problems" className="scroll-mt-24">
              <SectionTitle>Your problems</SectionTitle>
              {d.problems.length === 0 ? (
                <EmptyState title="No problems yet" body="Paste a rough description — we'll turn it into a clear task card." action={<Link href="/company/new" className={buttonVariants({ size: "sm" })}>Post your first problem</Link>} />
              ) : (
                <Card>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-4">Problem</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Difficulty</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Applicants</TableHead>
                        <TableHead className="pr-4" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {d.problems.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="max-w-md truncate pl-4 font-medium">{p.title}</TableCell>
                          <TableCell className="text-muted-foreground">{p.type === "project" ? "Project" : "Micro-task"}</TableCell>
                          <TableCell>
                            <DifficultyBadge difficulty={p.difficulty} />
                          </TableCell>
                          <TableCell>
                            <Badge className={STATUS[p.status].cls}>{STATUS[p.status].label}</Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono">{p.applicantsCount}</TableCell>
                          <TableCell className="pr-4 text-right">
                            <Link href={p.status === "draft" ? `/company/new?edit=${p.id}` : `/company/problems/${p.id}`} className="text-sm text-primary hover:underline">
                              {p.status === "draft" ? "Edit" : "Applicants"} →
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </section>

            <section>
              <SectionTitle>Active teams</SectionTitle>
              {d.activeTeams.length === 0 ? (
                <EmptyState icon={Users} title="No teams yet" body="Post a project and we'll suggest balanced teams from the applicants." />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {d.activeTeams.map((t) => (
                    <Link key={t.id} href={`/company/teams/${t.id}`}>
                      <Card className="transition-colors hover:border-primary/40">
                        <CardContent className="space-y-3 p-4">
                          <div className="flex items-center justify-between">
                            <p className="font-medium">{t.name}</p>
                            <span className="font-mono text-xs text-muted-foreground">{t.progress}%</span>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{t.problemTitle}</p>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div className="h-full bg-brand-gradient" style={{ width: `${t.progress}%` }} />
                          </div>
                          <p className="text-xs text-muted-foreground">{t.members.map((m) => m.name.split(" ")[0]).join(", ")}</p>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </Async>
    </PageContainer>
  );
}
