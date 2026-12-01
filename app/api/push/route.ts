import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { find, insert, newId, nowIso, remove, update } from "@/lib/db";

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const sub = await req.json();
    if (!sub?.endpoint) throw new HttpError(400, "Langganan tidak valid");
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
    await apiUser();
    const { endpoint } = await req.json();
    const existing = await find("notif", (n) => n.endpoint === endpoint);
    if (existing) await remove("notif", existing.id);
    return NextResponse.json({ ok: true });
  });
}
