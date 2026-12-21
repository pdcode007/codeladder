import { NextResponse, type NextRequest } from "next/server";
import { verifyWebhookSignature } from "@/lib/server/github";
import { handleGithubEvent } from "@/lib/server/services/webhook";

/** GitHub App webhook (F2 skill check, F4 sandbox bot, F7/F8 merged PRs, F17/F18 team activity). */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ error: { code: "bad_signature", message: "Invalid webhook signature.", requestId: "" } }, { status: 401 });
  }
  const event = req.headers.get("x-github-event") ?? "";
  const delivery = req.headers.get("x-github-delivery") ?? "";
  try {
    const result = await handleGithubEvent(event, JSON.parse(raw));
    console.info(`[webhook] ${delivery} ${event}: ${result}`);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error(`[webhook] ${delivery} ${event} failed`, e);
    // 500 makes GitHub retry the delivery.
    return NextResponse.json({ error: { code: "webhook_failed", message: "Webhook handling failed.", requestId: delivery } }, { status: 500 });
  }
}
