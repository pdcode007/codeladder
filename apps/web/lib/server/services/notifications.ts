import type { AppNotification, SessionUser } from "@codeladder/types";
import { env } from "../env";
import { newId, store } from "../mock-store";
import { db } from "../prisma";

/** F19: in-app notification for a user (no email). */
export async function notify(userId: string, n: Omit<AppNotification, "id" | "read" | "createdAt">): Promise<void> {
  if (env.useMocks) {
    const list = (store().notifications[userId] ??= []);
    list.unshift({ ...n, id: newId("n"), read: false, createdAt: new Date().toISOString() });
    return;
  }
  await db().notification.create({ data: { userId, kind: n.kind, title: n.title, body: n.body, href: n.href } });
}

/** Notification inbox key for a session user (mock company/mentor inboxes are keyed by company/mentor id). */
function mockInbox(user: SessionUser): string {
  if (user.role === "company") return "c1";
  return user.id;
}

export async function listNotifications(user: SessionUser): Promise<AppNotification[]> {
  if (env.useMocks) return store().notifications[mockInbox(user)] ?? [];
  const rows = await db().notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 });
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, href: r.href, read: r.read, createdAt: r.createdAt.toISOString() }));
}

export async function markAllRead(user: SessionUser): Promise<void> {
  if (env.useMocks) {
    for (const n of store().notifications[mockInbox(user)] ?? []) n.read = true;
    return;
  }
  await db().notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
}
