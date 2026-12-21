"use client";

import { createContext, useContext } from "react";
import type { SessionUser } from "@codeladder/types";
import { useApi } from "@/hooks/use-api";

interface SessionInfo {
  user: SessionUser | null;
  mocks: boolean;
  demoMode: boolean;
  loading: boolean;
  reload: () => void;
}

const Ctx = createContext<SessionInfo>({ user: null, mocks: true, demoMode: true, loading: true, reload: () => {} });

/** Who's signed in (or which demo user), and whether we're in mock mode. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const s = useApi<{ user: SessionUser | null; mocks: boolean; demoMode: boolean }>("/api/session");
  return (
    <Ctx.Provider value={{ user: s.data?.user ?? null, mocks: s.data?.mocks ?? true, demoMode: s.data?.demoMode ?? true, loading: s.loading, reload: s.reload }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSession = () => useContext(Ctx);
