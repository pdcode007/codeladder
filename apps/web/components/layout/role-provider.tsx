"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ROLE_HOME, roleFromPath, type Role } from "@/lib/roles";

const STORAGE_KEY = "codeladder.demo-role";
const listeners = new Set<() => void>();

interface RoleContextValue {
  role: Role;
  /** Switch the demo role and go to that role's home page. */
  switchRole: (role: Role) => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);

function readStoredRole(): Role {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "company" || value === "mentor" ? value : "student";
  } catch {
    return "student";
  }
}

function storeRole(role: Role): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, role);
  } catch {
    // Storage can be blocked (private window); the demo still works without it.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Demo role state (used until real login is on).
 * On role pages (/student, /company, /mentor) the role follows the URL;
 * on shared pages it falls back to the last role chosen.
 */
export function RoleProvider({
  children,
  sessionRole,
}: {
  children: React.ReactNode;
  /** Role from the real session when auth is enabled; overrides the demo switcher. */
  sessionRole?: Role | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const storedRole = useSyncExternalStore(subscribe, readStoredRole, () => "student" as Role);
  const fromPath = roleFromPath(pathname);
  const role: Role = fromPath ?? sessionRole ?? storedRole;

  useEffect(() => {
    if (fromPath && fromPath !== readStoredRole()) storeRole(fromPath);
  }, [fromPath]);

  const switchRole = useCallback(
    (next: Role) => {
      storeRole(next);
      // Server-side demo identity (cookie). The proxy also syncs it from the URL.
      void fetch("/api/demo/role", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role: next }) }).finally(() => {
        router.push(ROLE_HOME[next]);
        router.refresh();
      });
    },
    [router],
  );

  return <RoleContext.Provider value={{ role, switchRole }}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used inside <RoleProvider>");
  return ctx;
}
