import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { getReplayWorkspace } from "@/lib/server/services/replay";

export const GET = route<{ id: string }>(async ({ user, params }) => {
  await requireFlag("replay");
  return getReplayWorkspace(user, params.id);
}, { roles: ["student"] });
