import type { ExplainResponse } from "@codeladder/types";

/**
 * Recorded explainer answers (H2) for the demo repo, so the chat works with no
 * internet. Keys are matched loosely against the question + selected file/line.
 */
export const recordedExplainAnswers: { match: (q: string, path?: string, line?: number) => boolean; response: ExplainResponse }[] = [
  {
    match: (q, path) => /folder|src\b|directory/i.test(q) && (!path || path.startsWith("src")),
    response: {
      answer:
        "`src/` holds the library itself. `cart.ts` keeps line items and adds them up (src/cart.ts:13), `discount.ts` works out how much to take off (src/discount.ts:9), `format.ts` turns paise into “₹1,234.50” (src/format.ts:8), and `index.ts` re-exports the public API (src/index.ts:1). Everything is in integer paise, so rounding only happens in discount.ts.",
      references: [
        { path: "src/cart.ts", line: 13 },
        { path: "src/discount.ts", line: 9 },
        { path: "src/format.ts", line: 8 },
        { path: "src/index.ts", line: 1 },
      ],
      cached: true,
    },
  },
  {
    match: (q, path) => /test/i.test(q) || path === "tests/discount.test.ts",
    response: {
      answer:
        "`tests/discount.test.ts` checks the discount maths with Vitest. It covers flat discounts (tests/discount.test.ts:5), flat discounts bigger than the subtotal (tests/discount.test.ts:9) and a simple 10% case (tests/discount.test.ts:13). Notice there's no test for a percentage that doesn't divide evenly — that's exactly the bug in issue #41.",
      references: [
        { path: "tests/discount.test.ts", line: 5 },
        { path: "tests/discount.test.ts", line: 9 },
        { path: "tests/discount.test.ts", line: 13 },
      ],
      cached: true,
    },
  },
  {
    match: (q, path, line) => path === "src/discount.ts" && (line === undefined || (line >= 9 && line <= 14)),
    response: {
      answer:
        "`discountAmount` (src/discount.ts:9) returns how many paise to take off. For flat discounts it caps the amount at the subtotal (src/discount.ts:11). For percent discounts it multiplies and divides by 100, then uses `Math.floor` (src/discount.ts:13), which always rounds **down** — so 10% of 9999 paise (999.9) becomes 999, one paisa short. It also never checks that the percent is between 0 and 100.",
      references: [
        { path: "src/discount.ts", line: 9 },
        { path: "src/discount.ts", line: 11 },
        { path: "src/discount.ts", line: 13 },
      ],
      cached: true,
    },
  },
  {
    match: (_q, path) => path === "src/cart.ts",
    response: {
      answer:
        "`Cart` stores items in a Map keyed by SKU (src/cart.ts:14). `add` rejects non-integer prices so floats never sneak in (src/cart.ts:17) and merges quantities for the same SKU (src/cart.ts:21). `subtotal` sums price × quantity (src/cart.ts:36) and `total` hands off to `applyDiscount` (src/cart.ts:45).",
      references: [
        { path: "src/cart.ts", line: 14 },
        { path: "src/cart.ts", line: 17 },
        { path: "src/cart.ts", line: 36 },
        { path: "src/cart.ts", line: 45 },
      ],
      cached: true,
    },
  },
];

export const fallbackExplainAnswer: ExplainResponse = {
  answer:
    "This repo is a tiny cart library. Amounts are integers in paise (README.md:8), carts add up line items (src/cart.ts:36), and discounts are applied in one place (src/discount.ts:9). Select a file or a line and ask again for a more specific answer.",
  references: [
    { path: "README.md", line: 8 },
    { path: "src/cart.ts", line: 36 },
    { path: "src/discount.ts", line: 9 },
  ],
  cached: true,
};
