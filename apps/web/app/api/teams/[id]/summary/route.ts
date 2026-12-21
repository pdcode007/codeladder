import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { regenerateSummary } from "@/lib/server/services/teams";

export const POST = route<{ id: string }>(async ({ user, params }) => {
  await requireFlag("weeklySummary");
  return regenerateSummary(user, params.id);
}, { roles: ["mentor", "student"] });
