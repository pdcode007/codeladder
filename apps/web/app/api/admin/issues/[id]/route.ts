import { route } from "@/lib/server/route";
import { removeIssue } from "@/lib/server/services/admin";

export const DELETE = route<{ id: string }>(({ params }) => removeIssue(params.id), { roles: ["admin"] });
