"use client";

import Link from "next/link";
import { ArrowRight, MessageSquareText } from "lucide-react";
import type { ExplainBack } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { Async, EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<ExplainBack["status"], { label: string; cls: string }> = {
  pending: { label: "To answer", cls: "bg-primary/15 text-primary" },
  retry: { label: "One more try", cls: "bg-warning/15 text-warning" },
  passed: { label: "Passed · skill verified", cls: "bg-success/15 text-success" },
  failed: { label: "Not passed", cls: "bg-destructive/15 text-destructive" },
};

/** F8: all explain-back checks (after a passed replay or a merged PR). */
export default function ExplainBackListPage() {
  const state = useApi<ExplainBack[]>("/api/explain-back");
  return (
    <PageContainer eyebrow="Verification" title="Explain-back *checks*" description="Three short questions about code you wrote. Pass two of three and the skill is verified on your profile.">
      <Async
        state={state}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState icon={MessageSquareText} title="No checks yet" body="Pass a replay or get a PR merged — we'll ask you about it here." action={<Link href="/student/replay" className={buttonVariants({ size: "sm" })}>Try a replay</Link>} />}
      >
        {(items) => (
          <div className="space-y-3">
            {items.map((e) => (
              <Link key={e.id} href={`/student/explainback/${e.id}`} className="block">
                <Card className="transition-colors hover:border-primary/40">
                  <CardContent className="flex flex-wrap items-center gap-4 p-4">
                    <span className="grid size-10 place-items-center rounded-full bg-accent text-primary">
                      <MessageSquareText className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{e.sourceTitle}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.sourceType === "replay" ? "Replay" : "Merged PR"} · {e.skill || "General"} · attempt {Math.min(e.attempts + (e.status === "pending" || e.status === "retry" ? 1 : 0), e.maxAttempts)} of {e.maxAttempts}
                      </p>
                    </div>
                    <Badge className={cn(STATUS_LABEL[e.status].cls)}>{STATUS_LABEL[e.status].label}</Badge>
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </Async>
    </PageContainer>
  );
}
