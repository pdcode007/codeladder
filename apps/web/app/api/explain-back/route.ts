import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { listExplainBacks } from "@/lib/server/services/explainBack";

export const GET = route(async ({ user }) => {
  await requireFlag("explainBack");
  return listExplainBacks(user);
}, { roles: ["student"] });
