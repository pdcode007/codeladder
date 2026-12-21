import { badRequest } from "@/lib/server/errors";
import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { startExplainBack } from "@/lib/server/services/explainBack";

export const POST = route(async ({ user, body }) => {
  await requireFlag("explainBack");
  const b = body as { sourceType?: string; sourceId?: string };
  if ((b.sourceType !== "replay" && b.sourceType !== "pr") || !b.sourceId) throw badRequest("sourceType (replay | pr) and sourceId are required.");
  return startExplainBack(user, { sourceType: b.sourceType, sourceId: b.sourceId });
}, { roles: ["student"] });
