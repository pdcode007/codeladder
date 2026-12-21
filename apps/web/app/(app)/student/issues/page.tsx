"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { CircleDot, MessageSquare, Search, Target } from "lucide-react";
import type { LiveIssue } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { MatchMeter } from "@/components/shared/bits";
import { Async, EmptyState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

const RESP = { fast: "text-success", steady: "text-warning", slow: "text-muted-foreground" } as const;

/** F6: live good-first issues ranked for this student, each with a one-line reason. */
export default function IssuesPage() {
  return (
    <Suspense fallback={<div className="p-10"><LoadingState /></div>}>
      <Issues />
    </Suspense>
  );
}

function Issues() {
  const sp = useSearchParams();
  const state = useApi<LiveIssue[]>("/api/issues");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [lang, setLang] = useState("All");
  const [gapOnly, setGapOnly] = useState(false);
  const langs = useMemo(() => ["All", ...new Set((state.data ?? []).map((i) => i.language).filter(Boolean))], [state.data]);

  return (
    <PageContainer eyebrow="Rung 2 · Open source" title="Live issues *for you*" description="Good-first issues from active repos, ranked by how well they fit your skills — and whether they close a gap.">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="flex h-9 w-72 items-center gap-2 rounded-full border border-border bg-surface px-3 text-sm focus-within:border-primary/50">
          <Search className="size-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by title, repo or skill" aria-label="Filter issues" className="w-full bg-transparent outline-none placeholder:text-muted-foreground" />
        </label>
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language" className="h-9 rounded-full border border-border bg-surface px-3 text-sm">
          {langs.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <button onClick={() => setGapOnly(!gapOnly)} aria-pressed={gapOnly} className={cn("flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm", gapOnly ? "border-primary/60 bg-primary/10" : "border-border text-muted-foreground")}>
          <Target className="size-4" /> Closes a gap
        </button>
      </div>
      <Async state={state} isEmpty={(d) => d.length === 0} empty={<EmptyState icon={CircleDot} title="No live issues synced yet" body="The worker syncs issues from curated repos every 6 hours." />}>
        {(issues) => {
          const needle = q.trim().toLowerCase();
          const shown = issues.filter(
            (i) =>
              (lang === "All" || i.language === lang) &&
              (!gapOnly || i.closesGap) &&
              (!needle || i.title.toLowerCase().includes(needle) || i.repo.toLowerCase().includes(needle) || i.skills.some((s) => s.toLowerCase().includes(needle))),
          );
          if (!shown.length) return <EmptyState title="No issues match" body="Try clearing a filter." />;
          return (
            <div className="space-y-3">
              {shown.map((i) => (
                <Link key={i.id} href={`/student/issues/${i.id}`} className="block">
                  <Card className="transition-all hover:border-primary/40">
                    <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_auto]">
                      <div className="min-w-0 space-y-2">
                        <p className="font-mono text-xs text-muted-foreground">
                          {i.repo}#{i.issueNumber} · <span className={RESP[i.repoResponsiveness]}>{i.repoResponsiveness} reviews</span>
                        </p>
                        <p className="font-medium">{i.title}</p>
                        <p className="text-sm text-muted-foreground">{i.reason}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {i.closesGap && <Badge className="bg-primary/15 text-primary">Closes gap: {i.closesGap}</Badge>}
                          {i.skills.map((s) => (
                            <Badge key={s} variant="outline" className="text-[11px]">
                              {s}
                            </Badge>
                          ))}
                          {i.labels.slice(0, 2).map((l) => (
                            <Badge key={l} variant="secondary" className="text-[11px]">
                              {l}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 md:flex-col md:items-end md:justify-between">
                        <MatchMeter value={i.matchPercent} />
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MessageSquare className="size-3.5" /> {i.comments}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          );
        }}
      </Async>
    </PageContainer>
  );
}
