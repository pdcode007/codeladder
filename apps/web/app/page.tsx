"use client";

import { BookOpen } from "lucide-react";
import { LoginGate } from "@/components/auth/login-gate";
import { useUserWorkspace } from "@/components/layout/user-workspace-provider";
import { BookDesk } from "@/components/notebook/book-desk";

export default function HomePage() {
  const { profile, hydrated } = useUserWorkspace();

  if (!hydrated) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-brand-aura text-foreground">
        <div className="flex items-center gap-3 rounded-full border border-black/10 bg-white/60 px-5 py-2.5 backdrop-blur-md">
          <BookOpen className="size-4 animate-pulse text-primary" />
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Preparing your notebooks…
          </span>
        </div>
      </div>
    );
  }

  return profile.onboarded ? <BookDesk /> : <LoginGate />;
}
