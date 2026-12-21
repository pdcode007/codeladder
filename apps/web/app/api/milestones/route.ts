import type { MilestoneCreateRequest } from "@codeladder/types";
import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { createMilestone } from "@/lib/server/services/teams";

export const POST = route(async ({ user, body }) => {
  await requireFlag("milestones");
  return createMilestone(user, body as MilestoneCreateRequest);
});
