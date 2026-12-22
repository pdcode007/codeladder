"use client";

import Link from "next/link";
import { BookOpen, LogOut, Search, Settings2, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { GlassButton } from "@/components/liquid-glass";
import { signOutAction } from "@/app/actions";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import { ROLE_DEMO_USER, ROLE_LABELS } from "@/lib/roles";
import { Logo } from "./logo";
import { NotificationsMenu } from "./notifications-menu";
import { RoleSwitcher } from "./role-switcher";
import { useRole } from "./role-provider";
import { useSession } from "./session-provider";
import { useUserWorkspace } from "./user-workspace-provider";

export function TopBar() {
  const { role } = useRole();
  const { user, mocks, reload } = useSession();
  const { profile } = useUserWorkspace();
  const router = useRouter();
  const [q, setQ] = useState("");
  const demo = ROLE_DEMO_USER[role];
  const name = profile.onboarded && role === "student" ? profile.name : mocks ? demo.name : (user?.name ?? "");
  const subtitle =
    profile.onboarded && role === "student"
      ? `${profile.skills.length} skills · @${profile.username}`
      : mocks
        ? demo.subtitle
        : user
          ? ROLE_LABELS[user.role === "admin" ? "student" : user.role] + (user.role === "admin" ? " · admin" : "")
          : "";

  async function stopImpersonating() {
    await api("/api/admin/impersonate", { method: "DELETE" }).catch(() => undefined);
    reload();
    router.push("/admin");
    router.refresh();
  }

  return (
    <>
      {user?.impersonatedBy && (
        <div className="flex items-center justify-center gap-3 bg-brand-gradient px-4 py-1.5 text-xs font-medium text-white">
          <UserX className="size-3.5" /> You&apos;re viewing as {user.name} ({user.role}).
          <button onClick={stopImpersonating} className="rounded-full bg-black/25 px-2.5 py-0.5 hover:bg-black/40">
            Stop
          </button>
        </div>
      )}
      <header className="sticky top-0 z-40 flex h-topbar items-center gap-4 border-b border-border bg-background/80 px-5 backdrop-blur-xl">
        <div className="flex w-[calc(var(--spacing-sidebar)-1.25rem)] shrink-0 items-center">
          <Logo />
        </div>

        <form
          className="hidden min-w-0 flex-1 items-center lg:flex"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) router.push(`/student/issues?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <label className="flex h-9 w-full max-w-sm items-center gap-2 rounded-full border border-border bg-surface/90 px-3.5 text-sm text-muted-foreground focus-within:border-primary/50">
            <Search className="size-4 shrink-0" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search live issues by skill or repo…"
              aria-label="Search live issues"
              className="w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
        </form>

        <div className="ml-auto flex items-center gap-3">
          <GlassButton asChild size="sm" tint={0.75} icon={<BookOpen />} iconPosition="start">
            <Link href="/">Notebooks</Link>
          </GlassButton>
          {mocks && <RoleSwitcher />}
          {user?.role === "admin" && !mocks && (
            <Link href="/admin" className="hidden items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground md:flex">
              <Settings2 className="size-3.5" /> Admin
            </Link>
          )}
          {user && <NotificationsMenu userKey={`${user.id}-${role}`} />}
          <div className="flex items-center gap-2.5">
            <Avatar className="size-8 ring-1 ring-primary/35">
              {!mocks && user?.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
              <AvatarFallback className="bg-surface-raised text-xs font-semibold">
                {initials(name || demo.name)}
              </AvatarFallback>
            </Avatar>
            <div className="hidden leading-tight 2xl:block">
              <p className="text-sm font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
            {!mocks && user && (
              <form action={signOutAction}>
                <Button type="submit" variant="ghost" size="icon-sm" aria-label="Sign out" title="Sign out">
                  <LogOut />
                </Button>
              </form>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
