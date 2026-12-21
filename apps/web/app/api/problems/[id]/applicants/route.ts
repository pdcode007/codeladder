import { route } from "@/lib/server/route";
import { listApplicants } from "@/lib/server/services/problems";

export const GET = route<{ id: string }>(({ user, params }) => listApplicants(user, params.id), { roles: ["company"] });
