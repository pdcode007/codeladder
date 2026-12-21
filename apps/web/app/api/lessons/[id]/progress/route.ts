import { route } from "@/lib/server/route";
import { saveLessonProgress } from "@/lib/server/services/lessons";

export const POST = route<{ id: string }>(({ user, params, body }) => saveLessonProgress(user, params.id, body), { roles: ["student"] });
