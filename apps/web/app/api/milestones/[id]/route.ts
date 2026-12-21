import type { MilestoneUpdateRequest } from "@codeladder/types";
import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { updateMilestone } from "@/lib/server/services/teams";

export const PATCH = route<{ id: string }>(async ({ user, params, body }) => {
  await requireFlag("milestones");
  return updateMilestone(user, params.id, body as MilestoneUpdateRequest);
});
