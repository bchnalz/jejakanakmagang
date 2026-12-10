import { NextResponse } from "next/server";
import { cronSah } from "@/lib/cron-auth";
import { kirimNotifPulang } from "@/lib/absensi/notif-pulang";
import { absensiSiap } from "@/lib/absensi/store";

export const dynamic = "force-dynamic";

/**
 * "Sudah jam pulang" reminders. Called every 5 minutes by cron-job.org (Vercel Cron on
 * the Hobby plan runs at most hourly and can be up to an hour late). Needs the header
 * "Authorization: Bearer $CRON_SECRET". Setup: SETUP.md, "Notifikasi jam pulang".
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET belum diisi" }, { status: 503 });
  if (!cronSah(req)) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  if (!absensiSiap()) return NextResponse.json({ ok: true, terkirim: 0, ket: "absensi belum disambungkan" });
  try {
    return NextResponse.json({ ok: true, ...(await kirimNotifPulang()) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Gagal mengirim notifikasi jam pulang" }, { status: 500 });
  }
}
