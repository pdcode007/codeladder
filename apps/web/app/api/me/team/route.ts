import { route } from "@/lib/server/route";
import { myTeamId } from "@/lib/server/services/teams";

export const GET = route(async ({ user }) => ({ teamId: await myTeamId(user.id) }), { roles: ["student"] });
