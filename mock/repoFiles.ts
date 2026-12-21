import type { RepoFile, RepoTreeNode } from "@codeladder/types";

/**
 * A small fake repo, "tinyshop/cart-utils", at the parent commit of the
 * replay fix for issue #41 (percent discounts are off by one paisa).
 */
export const demoRepo = "tinyshop/cart-utils";
export const demoRepoCommit = "9f3c2ab";

export const repoFiles: RepoFile[] = [
  {
    path: "package.json",
    language: "json",
    content: `{
  "name": "@tinyshop/cart-utils",
  "version": "1.4.2",
  "description": "Tiny helpers for carts, discounts and INR formatting",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "test": "vitest run"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "vitest": "^1.6.0"
  }
}
`,
  },
  {
    path: "README.md",
    language: "markdown",
    content: `# cart-utils

Tiny, dependency-free helpers for shopping carts.

- \`Cart\` keeps line items and works out the subtotal in **paise** (integers only, no floats).
- \`applyDiscount\` takes a percent or flat discount.
- \`formatINR\` turns paise into a display string like \`₹1,234.50\`.

## Why paise?

Floating-point maths loses money: \`0.1 + 0.2 !== 0.3\`. Every amount in this
library is an integer number of paise, and rounding happens in exactly one place.

## Running tests

\`\`\`bash
npm install
npm test
\`\`\`
`,
  },
  {
    path: "src/index.ts",
    language: "typescript",
    content: `export { Cart } from "./cart";
export type { LineItem } from "./cart";
export { applyDiscount, discountAmount } from "./discount";
export type { Discount } from "./discount";
export { formatINR } from "./format";
`,
  },
  {
    path: "src/cart.ts",
    language: "typescript",
    content: `import { applyDiscount, type Discount } from "./discount";

export interface LineItem {
  sku: string;
  name: string;
  /** Unit price in paise. */
  price: number;
  quantity: number;
}

/**
 * A shopping cart. All amounts are integers in paise.
 */
export class Cart {
  private items = new Map<string, LineItem>();

  add(item: LineItem): void {
    if (!Number.isInteger(item.price) || item.price < 0) {
      throw new Error(\`Invalid price for \${item.sku}: \${item.price}\`);
    }
    const existing = this.items.get(item.sku);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      this.items.set(item.sku, { ...item });
    }
  }

  remove(sku: string): void {
    this.items.delete(sku);
  }

  lines(): LineItem[] {
    return [...this.items.values()];
  }

  /** Sum of price × quantity for every line, in paise. */
  subtotal(): number {
    let sum = 0;
    for (const line of this.items.values()) {
      sum += line.price * line.quantity;
    }
    return sum;
  }

  /** Subtotal after an optional discount, in paise. */
  total(discount?: Discount): number {
    return applyDiscount(this.subtotal(), discount);
  }

  isEmpty(): boolean {
    return this.items.size === 0;
  }
}
`,
  },
  {
    path: "src/discount.ts",
    language: "typescript",
    content: `export type Discount =
  | { kind: "percent"; value: number }
  | { kind: "flat"; value: number };

/**
 * How much to take off a subtotal, in paise.
 * Percent discounts are a share of the subtotal; flat discounts are a fixed amount.
 */
export function discountAmount(subtotal: number, discount: Discount): number {
  if (discount.kind === "flat") {
    return Math.min(discount.value, subtotal);
  }
  return Math.floor((subtotal * discount.value) / 100);
}

/** Subtotal minus the discount, never below zero. */
export function applyDiscount(subtotal: number, discount?: Discount): number {
  if (!discount) return subtotal;
  return Math.max(0, subtotal - discountAmount(subtotal, discount));
}
`,
  },
  {
    path: "src/format.ts",
    language: "typescript",
    content: `const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

/** 123450 paise -> "₹1,234.50" */
export function formatINR(paise: number): string {
  return inr.format(paise / 100);
}
`,
  },
  {
    path: "tests/discount.test.ts",
    language: "typescript",
    content: `import { describe, expect, it } from "vitest";
import { applyDiscount, discountAmount } from "../src/discount";

describe("discountAmount", () => {
  it("takes a flat amount off", () => {
    expect(discountAmount(10000, { kind: "flat", value: 500 })).toBe(500);
  });

  it("never takes more than the subtotal for flat discounts", () => {
    expect(discountAmount(300, { kind: "flat", value: 500 })).toBe(300);
  });

  it("takes a percentage off", () => {
    expect(discountAmount(10000, { kind: "percent", value: 10 })).toBe(1000);
  });
});

describe("applyDiscount", () => {
  it("returns the subtotal when there is no discount", () => {
    expect(applyDiscount(4999)).toBe(4999);
  });
});
`,
  },
];

/** The maintainer's real fix for issue #41 (PR #42). */
export const realFixDiff = `diff --git a/src/discount.ts b/src/discount.ts
--- a/src/discount.ts
+++ b/src/discount.ts
@@ -10,7 +10,8 @@ export function discountAmount(subtotal: number, discount: Discount): number {
   if (discount.kind === "flat") {
     return Math.min(discount.value, subtotal);
   }
-  return Math.floor((subtotal * discount.value) / 100);
+  const percent = Math.min(Math.max(discount.value, 0), 100);
+  return Math.round((subtotal * percent) / 100);
 }

diff --git a/tests/discount.test.ts b/tests/discount.test.ts
--- a/tests/discount.test.ts
+++ b/tests/discount.test.ts
@@ -14,6 +14,14 @@ describe("discountAmount", () => {
   it("takes a percentage off", () => {
     expect(discountAmount(10000, { kind: "percent", value: 10 })).toBe(1000);
   });
+
+  it("rounds percent discounts to the nearest paisa", () => {
+    expect(discountAmount(9999, { kind: "percent", value: 10 })).toBe(1000);
+  });
+
+  it("caps percent discounts at 100%", () => {
+    expect(discountAmount(5000, { kind: "percent", value: 150 })).toBe(5000);
+  });
 });
`;

/** Build a nested file tree from flat paths. */
export function buildTree(files: { path: string }[]): RepoTreeNode[] {
  const root: RepoTreeNode[] = [];
  for (const file of files) {
    const parts = file.path.split("/");
    let level = root;
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join("/");
      const isFile = i === parts.length - 1;
      let node = level.find((n) => n.name === part);
      if (!node) {
        node = isFile ? { name: part, path, type: "file" } : { name: part, path, type: "dir", children: [] };
        level.push(node);
      }
      if (!isFile) level = node.children!;
    });
  }
  const sort = (nodes: RepoTreeNode[]): RepoTreeNode[] =>
    nodes
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1))
      .map((n) => (n.children ? { ...n, children: sort(n.children) } : n));
  return sort(root);
}

export const repoTree: RepoTreeNode[] = buildTree(repoFiles);
