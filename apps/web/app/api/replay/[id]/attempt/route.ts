import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { attemptReplay } from "@/lib/server/services/replay";

export const POST = route<{ id: string }>(async ({ user, params, body }) => {
  await requireFlag("replay");
  return attemptReplay(user, params.id, body);
}, { roles: ["student"] });
