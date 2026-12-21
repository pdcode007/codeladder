import { route } from "@/lib/server/route";
import { getMySkills } from "@/lib/server/services/student";

export const GET = route(({ user }) => getMySkills(user), { roles: ["student"] });
