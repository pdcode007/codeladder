import { route } from "@/lib/server/route";
import { listUsers } from "@/lib/server/services/admin";

export const GET = route(({ req }) => listUsers(req.nextUrl.searchParams.get("q") ?? ""), { roles: ["admin"] });
