import { route } from "@/lib/server/route";
import { getSubmission } from "@/lib/server/services/problems";

export const GET = route<{ id: string }>(({ user, params }) => getSubmission(user, params.id));
