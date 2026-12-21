import { route } from "@/lib/server/route";
import { getTeam } from "@/lib/server/services/teams";

export const GET = route<{ id: string }>(({ user, params }) => getTeam(user, params.id));
