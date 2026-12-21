"use client";

import { Building2, GraduationCap, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/roles";
import { useRole } from "./role-provider";

const ROLE_ICONS: Record<Role, LucideIcon> = {
  student: UserRound,
  company: Building2,
  mentor: GraduationCap,
};

/** Demo-only: view the app as Student / Company / Faculty-Mentor without logging in. */
export function RoleSwitcher() {
  const { role, switchRole } = useRole();

  return (
    <div
      role="radiogroup"
      aria-label="View as role"
      className="flex items-center gap-1 rounded-full border border-border bg-surface p-1"
    >
      <span className="hidden pl-2 pr-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground xl:inline">
        View as
      </span>
      {ROLES.map((r) => {
        const Icon = ROLE_ICONS[r];
        const active = r === role;
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => switchRole(r)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-brand-gradient text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {ROLE_LABELS[r]}
          </button>
        );
      })}
    </div>
  );
}
