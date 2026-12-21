import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { createTeam } from "@/lib/server/services/teams";

export const POST = route(async ({ user, body }) => {
  await requireFlag("teamFormation");
  return createTeam(user, body as Parameters<typeof createTeam>[1]);
}, { roles: ["company"] });
