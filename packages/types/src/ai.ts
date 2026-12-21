/**
 * AI service request/response shapes.
 * `ai.gen.ts` is generated from the FastAPI OpenAPI spec by `npm run generate-types` (H5) — do not edit it by hand.
 */
import type { components, paths } from "./ai.gen";

export type { components, paths };
type S = components["schemas"];

export type PlacementRequest = S["PlacementRequest"];
export type PlacementResponse = S["PlacementResponse"];
export type MatchIssuesRequest = S["MatchIssuesRequest"];
export type MatchIssuesResponse = S["MatchIssuesResponse"];
export type MatchApplicantsRequest = S["MatchApplicantsRequest"];
export type MatchApplicantsResponse = S["MatchApplicantsResponse"];
export type ExplainRequest = S["ExplainRequest"];
export type ExplainResponse = S["ExplainResponse"];
export type ReplayRunRequest = S["ReplayRunRequest"];
export type ReplayRunResponse = S["ReplayRunResponse"];
export type ExplainBackQuestionsRequest = S["ExplainBackQuestionsRequest"];
export type ExplainBackQuestionsResponse = S["ExplainBackQuestionsResponse"];
export type ExplainBackGradeRequest = S["ExplainBackGradeRequest"];
export type ExplainBackGradeResponse = S["ExplainBackGradeResponse"];
export type StructureProblemRequest = S["StructureProblemRequest"];
export type StructureProblemResponse = S["StructureProblemResponse"];
export type DifficultyRequest = S["DifficultyRequest"];
export type DifficultyResponse = S["DifficultyResponse"];
export type TeamSuggestRequest = S["TeamSuggestRequest"];
export type TeamSuggestResponse = S["TeamSuggestResponse"];
export type WeeklySummaryRequest = S["WeeklySummaryRequest"];
export type WeeklySummaryResponse = S["WeeklySummaryResponse"];
export type IndexRepoRequest = S["IndexRepoRequest"];
export type IndexRepoResponse = S["IndexRepoResponse"];
export type SandboxReviewRequest = S["SandboxReviewRequest"];
export type SandboxReviewResponse = S["SandboxReviewResponse"];
export type MentorSuggestRequest = S["MentorSuggestRequest"];
export type MentorSuggestResponse = S["MentorSuggestResponse"];
export type TagIssueRequest = S["TagIssueRequest"];
export type TagIssueResponse = S["TagIssueResponse"];
export type ExplainBackQuestion = S["ExplainBackQuestion"];
export type RubricItem = S["RubricItem"];
