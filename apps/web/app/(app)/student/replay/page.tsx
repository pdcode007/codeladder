"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Clock, History } from "lucide-react";
import type { Difficulty, ReplayIssue } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { DifficultyBadge } from "@/components/shared/bits";
import { Async, EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

const FILTERS: ("All" | Difficulty)[] = ["All", "Easy", "Medium", "Hard"];

/** F5: Replay mode list — real issues that were already fixed. */
export default function ReplayListPage() {
  const state = useApi<ReplayIssue[]>("/api/replay");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [lang, setLang] = useState("All");
  const langs = useMemo(() => ["All", ...new Set((state.data ?? []).map((r) => r.language))], [state.data]);

  return (
    <PageContainer
      eyebrow="Rung 2 · Practice"
      title="Replay *mode*"
      description="Each issue was fixed for real. We rewind the repo to just before the fix — you write your own, run the real tests, then compare with what was merged."
    >
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full border px-3 py-1 text-xs", filter === f ? "border-primary/60 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
            {f}
          </button>
        ))}
        <span className="mx-2 h-4 w-px bg-border" />
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language" className="h-7 rounded-full border border-border bg-surface px-3 text-xs">
          {langs.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      <Async state={state} isEmpty={(d) => d.length === 0} empty={<EmptyState icon={History} title="No replay issues yet" body="The worker mines these from curated repos. Ask an admin to run “mine-replays”." />}>
        {(issues) => {
          const shown = issues.filter((r) => (filter === "All" || r.difficulty === filter) && (lang === "All" || r.language === lang));
          if (!shown.length) return <EmptyState title="Nothing matches those filters" />;
          return (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map((r) => (
                <Link key={r.id} href={`/student/replay/${r.id}`} className="group">
                  <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-glow">
                    <CardContent className="flex h-full flex-col gap-3 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs text-muted-foreground">
                          {r.repo}#{r.issueNumber}
                        </span>
                        <DifficultyBadge difficulty={r.difficulty} />
                      </div>
                      <p className="font-medium leading-snug">{r.title}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {r.skills.map((s) => (
                          <Badge key={s} variant="outline" className="text-[11px]">
                            {s}
                          </Badge>
                        ))}
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" /> ~{r.estimatedMinutes} min · {r.language}
                        </span>
                        {r.bestScore !== null ? (
                          <span className={cn("font-mono", r.bestScore >= 60 ? "text-success" : "text-warning")}>Best {r.bestScore}</span>
                        ) : (
                          <span className="flex items-center gap-1 text-primary opacity-0 transition-opacity group-hover:opacity-100">
                            Start <ArrowRight className="size-3.5" />
                          </span>
                        )}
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
