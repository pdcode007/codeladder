import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { suggestTeams } from "@/lib/server/services/teams";

export const POST = route<{ id: string }>(async ({ user, params }) => {
  await requireFlag("teamFormation");
  return suggestTeams(user, params.id);
}, { roles: ["company"] });
