import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { listIssues } from "@/lib/server/services/issues";

export const GET = route(async ({ user }) => {
  await requireFlag("liveIssues");
  return listIssues(user);
}, { roles: ["student"] });
