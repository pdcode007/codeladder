import { route } from "@/lib/server/route";
import { acceptApplication } from "@/lib/server/services/problems";

export const POST = route<{ id: string }>(({ user, params }) => acceptApplication(user, params.id), { roles: ["company"] });
