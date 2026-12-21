"use client";

import Link from "next/link";
import { use, useState } from "react";
import { BadgeCheck, ExternalLink, Lock, Send, Star, TrendingUp } from "lucide-react";
import type { RatingResponse, Submission } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { DiffView, Stars } from "@/components/shared/bits";
import { Async, InlineError, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useApi, useMutation } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const STAR_LABEL = ["", "Didn't meet the brief", "Needs a lot of changes", "Solid, some fixes needed", "Great — ready to merge", "Outstanding"];

/** F14: rate finished work. The rating becomes private proof on the student's profile. */
export default function ReviewPage({ params }: PageProps<"/company/review/[id]">) {
  const { id } = use(params);
  const state = useApi<Submission>(`/api/submissions/${id}`);
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [hire, setHire] = useState(false);
  const [done, setDone] = useState<RatingResponse | null>(null);
  const rate = useMutation(() => api<RatingResponse>("/api/ratings", { body: { submissionId: id, stars, feedback, hireInterest: hire } }));

  return (
    <PageContainer eyebrow="Rate work" title={state.data?.problem.title ?? "Review"}>
      <Async state={state} loading={<LoadingState rows={4} />}>
        {(s) => {
          const rating = done?.rating ?? s.rating;
          return (
            <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
              <section className="space-y-4">
                <Card>
                  <CardContent className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link href={`/p/${s.student.username}`} target="_blank" className="font-medium hover:underline">
                        {s.student.name}
                      </Link>
                      <span className="text-xs text-muted-foreground">submitted {timeAgo(s.submittedAt)}</span>
                      {s.explainBackPassed ? (
                        <Badge className="bg-success/15 text-success">
                          <BadgeCheck /> Passed explain-back
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">Explain-back not done yet</Badge>
                      )}
                      <a href={s.prUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-auto gap-1.5")}>
                        Open PR <ExternalLink className="size-3.5" />
                      </a>
                    </div>
                    <p className="text-sm text-foreground/90">{s.summary}</p>
                  </CardContent>
                </Card>
                {s.diff ? <DiffView diff={s.diff} maxHeight="36rem" /> : <p className="text-sm text-muted-foreground">The diff will appear once GitHub sends it. Open the PR to review it there.</p>}
              </section>

              <aside>
                {rating ? (
                  <Card className="border-success/30">
                    <CardContent className="space-y-3 p-5">
                      <Stars value={rating.stars} size="lg" />
                      <p className="text-sm">{rating.feedback}</p>
                      {rating.hireInterest && <Badge className="bg-primary/15 text-primary">Interested in hiring</Badge>}
                      {done && (
                        <div className="rounded-xl bg-surface p-3 text-sm">
                          {done.unlocked.length ? (
                            <p className="flex items-start gap-2">
                              <TrendingUp className="mt-0.5 size-4 shrink-0 text-success" />
                              {s.student.name.split(" ")[0]} unlocked Rung {done.unlocked[0].rung} in {done.unlocked.map((u) => u.skill).join(", ")}.
                            </p>
                          ) : (
                            <p className="text-muted-foreground">Saved. Ratings of 4★+ with a passed explain-back unlock the next rung.</p>
                          )}
                        </div>
                      )}
                      <Link href="/company" className="text-sm text-primary hover:underline">
                        Back to dashboard →
                      </Link>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Your rating</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <div className="flex gap-1" role="radiogroup" aria-label="Stars" onMouseLeave={() => setHover(0)}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onMouseEnter={() => setHover(n)} onClick={() => setStars(n)} className="p-0.5">
                              <Star className={cn("size-8 transition-colors", n <= (hover || stars) ? "fill-primary text-primary" : "text-muted-foreground/40")} />
                            </button>
                          ))}
                        </div>
                        <p className="mt-1 h-4 text-xs text-muted-foreground">{STAR_LABEL[hover || stars]}</p>
                      </div>
                      <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={5} placeholder="What went well, and one thing to do better next time." aria-label="Feedback" className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary/50" />
                      <label className="flex items-center justify-between gap-3 text-sm">
                        Interested in hiring this student
                        <Switch checked={hire} onCheckedChange={setHire} />
                      </label>
                      <p className="flex items-start gap-2 rounded-lg bg-surface p-3 text-xs text-muted-foreground">
                        <Lock className="mt-0.5 size-3.5 shrink-0" /> On their public profile this shows as “Verified by your company, details private”.
                      </p>
                      <Button className="h-10 w-full rounded-full bg-brand-gradient" disabled={!stars || feedback.trim().length < 10 || rate.pending} onClick={async () => { const r = await rate.run(); if (r) setDone(r); }}>
                        <Send /> {rate.pending ? "Saving…" : "Submit rating"}
                      </Button>
                      <InlineError error={rate.error} />
                    </CardContent>
                  </Card>
                )}
              </aside>
            </div>
          );
        }}
      </Async>
    </PageContainer>
  );
}
