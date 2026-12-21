import type { AppNotification } from "@codeladder/types";

export const notifications: Record<string, AppNotification[]> = {
  s1: [
    { id: "n1", kind: "rating_received", title: "Pixelforge Studio rated your work 5★", body: "Accessibility moved to Rung 4.", href: "/p/aarav", read: false, createdAt: "2026-12-19T15:20:00Z" },
    { id: "n2", kind: "explain_back_ready", title: "Explain-back ready", body: "3 questions about your cart-utils#41 replay fix.", href: "/student/explainback/eb1", read: false, createdAt: "2026-12-18T09:00:00Z" },
    { id: "n3", kind: "pr_merged", title: "PR merged in readable-dates", body: "#230 docs for locale option was merged.", href: "/p/aarav", read: true, createdAt: "2026-11-28T10:00:00Z" },
    { id: "n4", kind: "task_accepted", title: "You joined Team Sprout", body: "Greenleaf Analytics · Crop yield dashboard", href: "/student/team/t1", read: true, createdAt: "2026-11-21T10:00:00Z" },
  ],
  c1: [
    { id: "n5", kind: "rating_received", title: "New submission to rate", body: "Aarav Sharma submitted 'Fix paise rounding in invoice PDFs'.", href: "/company/review/r1", read: false, createdAt: "2026-12-17T16:30:00Z" },
  ],
  m1: [
    { id: "n6", kind: "pr_merged", title: "Team Sprout merged 6 PRs this week", body: "Weekly summary is ready.", href: "/mentor", read: false, createdAt: "2026-12-20T08:00:00Z" },
  ],
};
