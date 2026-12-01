import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { jalankan } from "@/lib/pengingat";

export const dynamic = "force-dynamic";

function sah(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Called by Vercel Cron once an hour between 07:00 and 21:00 WIB (see vercel.json).
 * Vercel sends "Authorization: Bearer $CRON_SECRET" by itself when that variable is set.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET belum diisi" }, { status: 503 });
  if (!sah(req)) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, ...(await jalankan()) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Gagal menjalankan pengingat" }, { status: 500 });
  }
}
