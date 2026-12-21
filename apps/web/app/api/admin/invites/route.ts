import { route } from "@/lib/server/route";
import { createInvite, listInvites } from "@/lib/server/services/admin";

export const GET = route(() => listInvites(), { roles: ["admin"] });
export const POST = route(({ body }) => createInvite(body as Parameters<typeof createInvite>[0]), { roles: ["admin"] });
