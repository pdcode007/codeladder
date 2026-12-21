"use client";

import { use } from "react";
import type { Team } from "@codeladder/types";
import { PageContainer } from "@/components/layout/page-container";
import { Async, LoadingState } from "@/components/shared/states";
import { TeamView } from "@/components/team/team-view";
import { useApi } from "@/hooks/use-api";

export default function MentorTeamPage({ params }: PageProps<"/mentor/teams/[id]">) {
  const { id } = use(params);
  const state = useApi<Team>(`/api/teams/${id}`);
  return (
    <PageContainer eyebrow="Guiding" title={state.data?.name ?? "Team"}>
      <Async state={state} loading={<LoadingState rows={4} />}>
        {(team) => <TeamView team={team} viewer="mentor" onChange={(t) => state.setData(t)} />}
      </Async>
    </PageContainer>
  );
}
