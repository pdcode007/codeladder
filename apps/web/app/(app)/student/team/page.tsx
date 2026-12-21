"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Users } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { buttonVariants } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";

/** Sends the student to their current team, or explains how to join one. */
export default function MyTeamRedirect() {
  const router = useRouter();
  const state = useApi<{ teamId: string | null }>("/api/me/team");
  const teamId = state.data?.teamId;
  useEffect(() => {
    if (teamId) router.replace(`/student/team/${teamId}`);
  }, [teamId, router]);

  return (
    <PageContainer eyebrow="Rung 4" title="My *team*">
      {state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : !state.data || teamId ? (
        <LoadingState rows={3} />
      ) : (
        <EmptyState
          icon={Users}
          title="You're not on a team yet"
          body="Teams form around industry projects. Apply to a project and the company will build balanced teams from applicants."
          action={<Link href="/student/tasks" className={buttonVariants({ size: "sm" })}>Browse projects</Link>}
        />
      )}
    </PageContainer>
  );
}
