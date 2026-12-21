import { route } from "@/lib/server/route";
import { markAllRead } from "@/lib/server/services/notifications";

export const POST = route(async ({ user }) => {
  await markAllRead(user);
  return { ok: true };
});
