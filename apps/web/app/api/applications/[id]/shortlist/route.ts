import { route } from "@/lib/server/route";
import { shortlistApplication } from "@/lib/server/services/problems";

export const POST = route<{ id: string }>(({ user, params }) => shortlistApplication(user, params.id), { roles: ["company"] });
