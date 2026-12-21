import { getFlags } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { listNotifications } from "@/lib/server/services/notifications";

export const GET = route(async ({ user }) => ((await getFlags()).notifications ? listNotifications(user) : []));
