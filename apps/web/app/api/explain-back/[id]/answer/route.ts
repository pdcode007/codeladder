import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { answerExplainBack } from "@/lib/server/services/explainBack";

export const POST = route<{ id: string }>(async ({ user, params, body }) => {
  await requireFlag("explainBack");
  return answerExplainBack(user, params.id, body);
}, { roles: ["student"] });
