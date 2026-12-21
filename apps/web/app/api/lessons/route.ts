import { route } from "@/lib/server/route";
import { getLessons } from "@/lib/server/services/lessons";

export const GET = route(({ user }) => getLessons(user), { roles: ["student"] });
