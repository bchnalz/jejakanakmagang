import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { find, insert, newId, nowIso, remove, update } from "@/lib/db";

/** A browser push subscription: an https endpoint plus its two keys, nothing more. */
function validSubscription(sub: unknown): sub is { endpoint: string } {
  const s = sub as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 1000) return false;
  try {
    if (new URL(s.endpoint).protocol !== "https:") return false;
  } catch {
    return false;
  }
  return typeof s.keys?.p256dh === "string" && typeof s.keys?.auth === "string" && JSON.stringify(sub).length < 2000;
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const sub = await req.json();
    if (!validSubscription(sub)) throw new HttpError(400, "Langganan tidak valid");
    const existing = await find("notif", (n) => n.endpoint === sub.endpoint);
    if (existing) {
      await update("notif", existing.id, { user_id: user.id, langganan: JSON.stringify(sub) });
    } else {
      await insert("notif", {
        id: newId(),
        user_id: user.id,
        endpoint: sub.endpoint,
        langganan: JSON.stringify(sub),
        dibuat_pada: nowIso(),
      });
    }
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const { endpoint } = await req.json();
    // Only your own subscription can be removed.
    const existing = await find("notif", (n) => n.endpoint === endpoint && n.user_id === user.id);
    if (existing) await remove("notif", existing.id);
    return NextResponse.json({ ok: true });
  });
}
