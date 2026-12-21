import { route } from "@/lib/server/route";
import { getMe } from "@/lib/server/services/student";

export const GET = route(({ user }) => getMe(user));
