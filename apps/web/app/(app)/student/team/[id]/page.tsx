"use client";

import { use } from "react";
import type { Team } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { Async, LoadingState } from "@/components/shared/states";
import { TeamView } from "@/components/team/team-view";
import { useApi } from "@/hooks/use-api";

export default function StudentTeamPage({ params }: PageProps<"/student/team/[id]">) {
  const { id } = use(params);
  const state = useApi<Team>(`/api/teams/${id}`);
  return (
    <PageContainer eyebrow="Rung 4 · Team" title={state.data?.name ?? "Team"}>
      <Async state={state} loading={<LoadingState rows={4} />}>
        {(team) => <TeamView team={team} viewer="student" onChange={(t) => state.setData(t)} />}
      </Async>
    </PageContainer>
  );
}
