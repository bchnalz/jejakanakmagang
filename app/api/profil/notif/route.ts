import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { update } from "@/lib/db";
import { isNotifJenis, jenisUntuk, notifMati } from "@/lib/notif";

/** Switch one kind of notification on or off for yourself. Body: { jenis, nyala }. */
export async function POST(req: Request) {
  return handle(async () => {
    const me = await apiUser();
    const b = await req.json().catch(() => ({}));
    const jenis = String(b.jenis ?? "");
    if (!isNotifJenis(jenis) || !jenisUntuk(me.peran).includes(jenis)) throw new HttpError(400, "Jenis notifikasi tidak dikenal");
    const mati = notifMati(me);
    if (b.nyala === true) mati.delete(jenis);
    else if (b.nyala === false) mati.add(jenis);
    else throw new HttpError(400, "Pilihan tidak valid");
    // Keep only known kinds, so the cell never holds anything else.
    await update("users", me.id, { notif_mati: [...mati].filter(isNotifJenis).sort().join(",") });
    return NextResponse.json({ ok: true });
  });
}
