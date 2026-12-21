"use client";

import { AlertTriangle, Inbox, Lock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Skeleton blocks shaped roughly like the content that's coming. */
export function LoadingState({ rows = 3, className, label = "Loading…" }: { rows?: number; className?: string; label?: string }) {
  return (
    <div className={cn("space-y-3", className)} role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-xl bg-surface-raised" style={{ opacity: 1 - i * 0.18 }} />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon: Icon = Inbox,
  className,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <Card className={cn("border-dashed bg-surface/60", className)}>
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-accent text-primary">
          <Icon className="size-5" />
        </span>
        <p className="font-heading text-sm">{title}</p>
        {body && <p className="max-w-sm text-sm text-muted-foreground">{body}</p>}
        {action}
      </CardContent>
    </Card>
  );
}

/** Friendly error with retry. Shows the request id so a bug report can be traced (H10). */
export function ErrorState({ error, onRetry, className }: { error: ApiClientError | Error; onRetry?: () => void; className?: string }) {
  const e = error as ApiClientError;
  const forbidden = e.status === 403;
  const off = e.code === "feature_off";
  const Icon = forbidden ? Lock : AlertTriangle;
  return (
    <Card className={cn("border-destructive/30 bg-destructive/5", className)} role="alert">
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-destructive/15 text-destructive">
          <Icon className="size-5" />
        </span>
        <p className="font-heading text-sm">{forbidden ? "You don't have access to this" : off ? "This feature is switched off" : "That didn't work"}</p>
        <p className="max-w-md text-sm text-muted-foreground">{error.message}</p>
        {e.requestId && <p className="font-mono text-[11px] text-muted-foreground/70">Request ID: {e.requestId}</p>}
        {onRetry && !forbidden && !off && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw /> Try again
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** Small inline error under a form or button. */
export function InlineError({ error }: { error: { message: string; requestId?: string } | null }) {
  if (!error) return null;
  return (
    <p className="flex items-start gap-1.5 text-sm text-destructive" role="alert">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {error.message}
        {error.requestId ? <span className="ml-1 font-mono text-[11px] opacity-70">({error.requestId})</span> : null}
      </span>
    </p>
  );
}

/** Renders loading / error / empty / content for a `useApi` result. */
export function Async<T>({
  state,
  children,
  isEmpty,
  empty,
  loading,
}: {
  state: { data: T | undefined; error: ApiClientError | null; loading: boolean; reload: () => void };
  children: (data: T) => React.ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: React.ReactNode;
  loading?: React.ReactNode;
}) {
  if (state.error && state.data === undefined) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (state.data === undefined) return <>{loading ?? <LoadingState />}</>;
  if (isEmpty?.(state.data)) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;
  return <>{children(state.data)}</>;
}
