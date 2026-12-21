import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { listReplay } from "@/lib/server/services/replay";

export const GET = route(async ({ user }) => {
  await requireFlag("replay");
  return listReplay(user);
}, { roles: ["student"] });
