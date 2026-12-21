import { route } from "@/lib/server/route";
import { explain } from "@/lib/server/services/explain";

export const POST = route(({ user, body }) => explain(user, body));
