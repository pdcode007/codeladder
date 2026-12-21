import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { getExplainBack } from "@/lib/server/services/explainBack";

export const GET = route<{ id: string }>(async ({ user, params }) => {
  await requireFlag("explainBack");
  return getExplainBack(user, params.id);
}, { roles: ["student"] });
