import type { RatingRequest } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { rateSubmission } from "@/lib/server/services/problems";

export const POST = route(({ user, body }) => rateSubmission(user, body as RatingRequest), { roles: ["company"] });
