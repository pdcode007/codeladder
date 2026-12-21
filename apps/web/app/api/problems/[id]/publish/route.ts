import { route } from "@/lib/server/route";
import { publishProblem } from "@/lib/server/services/problems";

export const POST = route<{ id: string }>(({ user, params }) => publishProblem(user, params.id), { roles: ["company"] });
