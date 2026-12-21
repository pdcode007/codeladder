"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, ROLE_HOME, ROLE_LABELS, ROLE_NAV } from "@/lib/roles";
import { useSession } from "./session-provider";
import { useRole } from "./role-provider";

export function Sidebar() {
  const { role } = useRole();
  const pathname = usePathname();
  const { user, mocks } = useSession();
  const inAdmin = pathname.startsWith("/admin");
  const sections = inAdmin ? ADMIN_NAV : user?.role === "admin" ? [...ROLE_NAV[role], ...ADMIN_NAV] : ROLE_NAV[role];

  const isActive = (href: string) => {
    const path = href.split("#")[0];
    if (path === ROLE_HOME[role]) return pathname === path;
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <aside className="sticky top-topbar hidden h-[calc(100dvh-var(--spacing-topbar))] w-sidebar shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="px-5 pb-2 pt-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
          {inAdmin ? "Admin" : ROLE_LABELS[role]} view
        </p>
      </div>

      <nav aria-label={`${ROLE_LABELS[role]} navigation`} className="flex-1 overflow-y-auto px-3 pb-6">
        {sections.map((section, i) => (
          <div key={section.title ?? i} className="mt-4 first:mt-1">
            {section.title && (
              <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                {section.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      )}
                    >
                      {active && (
                        <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-brand-gradient" />
                      )}
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                        )}
                        aria-hidden
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="m-3 rounded-xl border border-border bg-surface p-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{mocks ? "Demo mode" : "Live"}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {mocks ? "Mock data — switch roles at the top. Changes reset when the server restarts." : "Connected to GitHub, the database and the AI service."}
        </p>
        <Link href="/status" className="mt-2 inline-block text-xs text-primary hover:underline">
          System status →
        </Link>
      </div>
    </aside>
  );
}
