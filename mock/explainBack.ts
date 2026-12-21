import type { ExplainBack } from "@codeladder/types";
import { realFixDiff } from "./repoFiles";

export const explainBacks: ExplainBack[] = [
  {
    id: "eb1",
    sourceType: "replay",
    sourceId: "rp1",
    sourceTitle: "tinyshop/cart-utils#41 — discount rounding",
    skill: "TypeScript",
    diff: realFixDiff,
    questions: [
      { id: "q1", kind: "why", text: "Why does Math.round give the right answer for 10% of 9999 paise when Math.floor didn't?" },
      { id: "q2", kind: "what_if", text: "What would happen if someone passed a percent discount of 150 and you hadn't added the clamp?" },
      { id: "q3", kind: "what_breaks", text: "If amounts were stored in rupees as floats instead of integer paise, what could break in this function?" },
    ],
    status: "pending",
    attempts: 0,
    maxAttempts: 2,
    grades: [],
    hint: null,
  },
];

/** Keywords the mock grader looks for in a good answer, per question. */
export const explainBackRubric: Record<string, { keywords: string[]; hint: string }> = {
  q1: { keywords: ["999.9", "round", "nearest", "floor", "down", "truncat"], hint: "10% of 9999 is 999.9. Think about what floor does to .9 versus what round does." },
  q2: { keywords: ["negative", "more than", "subtotal", "below zero", "max", "150", "exceed"], hint: "150% of the subtotal is bigger than the subtotal itself. What would the total become?" },
  q3: { keywords: ["float", "precision", "0.1", "rounding error", "decimal", "binary", "integer"], hint: "Try 0.1 + 0.2 in a JS console. What does that mean for money?" },
};
