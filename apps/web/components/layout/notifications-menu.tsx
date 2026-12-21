"use client";

import Link from "next/link";
import { Bell, CheckCheck, GitMerge, MessageSquareText, Star, ThumbsUp } from "lucide-react";
import { useState } from "react";
import type { AppNotification } from "@codeladder/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICONS: Record<AppNotification["kind"], React.ComponentType<{ className?: string }>> = {
  task_accepted: ThumbsUp,
  pr_merged: GitMerge,
  explain_back_ready: MessageSquareText,
  rating_received: Star,
};

/** F19: in-app notifications (bell + dropdown). */
export function NotificationsMenu({ userKey }: { userKey: string }) {
  const [open, setOpen] = useState(false);
  const n = useApi<AppNotification[]>(`/api/notifications?u=${userKey}`);
  const unread = (n.data ?? []).filter((x) => !x.read).length;

  async function markRead() {
    await api("/api/notifications/read", { method: "POST" }).catch(() => undefined);
    n.setData((list) => list?.map((x) => ({ ...x, read: true })));
  }

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) n.reload();
      }}
    >
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`} className="relative" />}>
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 font-mono text-[9px] text-primary-foreground">{unread}</span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-heading text-sm">Notifications</p>
          {unread > 0 && (
            <Button variant="ghost" size="xs" onClick={markRead}>
              <CheckCheck /> Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {n.error && <p className="p-4 text-sm text-destructive">{n.error.message}</p>}
          {!n.error && n.data === undefined && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
          {n.data?.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>}
          {n.data?.map((x) => {
            const Icon = ICONS[x.kind];
            return (
              <Link
                key={x.id}
                href={x.href}
                onClick={() => setOpen(false)}
                className={cn("flex gap-3 border-b border-border/60 px-4 py-3 text-sm last:border-0 hover:bg-muted/50", !x.read && "bg-primary/5")}
              >
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-accent text-primary">
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium">
                    {x.title}
                    {!x.read && <span className="size-1.5 rounded-full bg-primary" />}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{x.body}</span>
                  <span className="mt-1 block font-mono text-[10px] text-muted-foreground/70">{timeAgo(x.createdAt)}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
