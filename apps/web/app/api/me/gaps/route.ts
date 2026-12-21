import { route } from "@/lib/server/route";
import { getGaps } from "@/lib/server/services/student";

export const GET = route(({ user }) => getGaps(user), { roles: ["student"] });
