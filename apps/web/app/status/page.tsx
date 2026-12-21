"use client";

import Link from "next/link";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import type { StatusCheck, StatusResponse } from "@codeladder/types";
import { Logo } from "@/components/layout/logo";
import { Async, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const LABEL: Record<StatusCheck["name"], string> = {
  database: "Database (Postgres + pgvector)",
  redis: "Redis (queues + cache)",
  ai_service: "AI service (FastAPI)",
  github: "GitHub API",
  llm: "LLM",
};

/** H12: is everything up? Check this before a demo. */
export default function StatusPage() {
  const state = useApi<StatusResponse>("/api/status");
  return (
    <div className="min-h-dvh bg-brand-aura">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6">
        <Logo />
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">Home</Link>
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-16">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">System status</p>
            <h1 className="mt-2 text-3xl font-semibold">
              {state.data ? (state.data.checks.every((c) => c.ok) ? "All systems go" : "Something needs attention") : "Checking…"}
            </h1>
            {state.data && (
              <p className="mt-1 text-sm text-muted-foreground">
                {state.data.mocks ? "Mock mode (USE_MOCKS=true) — the app runs on demo data." : "Live mode."} Checked {timeAgo(state.data.checkedAt)}.
              </p>
            )}
          </div>
          <Button variant="outline" onClick={state.reload} disabled={state.loading}>
            <RefreshCw className={cn(state.loading && "animate-spin")} /> Re-check
          </Button>
        </div>
        <Async state={state} loading={<LoadingState rows={5} />}>
          {(s) => (
            <Card>
              <CardContent className="divide-y divide-border p-0">
                {s.checks.map((c) => (
                  <div key={c.name} className="flex items-center gap-4 px-5 py-4">
                    {c.ok ? <CheckCircle2 className="size-5 shrink-0 text-success" /> : <XCircle className="size-5 shrink-0 text-destructive" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{LABEL[c.name]}</p>
                      <p className="truncate text-sm text-muted-foreground">{c.detail}</p>
                    </div>
                    {c.latencyMs !== null && <span className="font-mono text-xs text-muted-foreground">{c.latencyMs} ms</span>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </Async>
        <p className="mt-6 text-xs text-muted-foreground">
          Want to see how errors look? Open any page with <Link href="/student?simulateError=1" className="font-mono text-primary hover:underline">?simulateError=1</Link> (demo mode only).
        </p>
      </main>
    </div>
  );
}
