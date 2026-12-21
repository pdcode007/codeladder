import { requireFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";
import { getIssueWorkspace } from "@/lib/server/services/issues";

export const GET = route<{ id: string }>(async ({ user, params }) => {
  await requireFlag("liveIssues");
  return getIssueWorkspace(user, params.id);
}, { roles: ["student"] });
