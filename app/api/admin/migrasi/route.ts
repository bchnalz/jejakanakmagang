import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { dbUrl, semuaStatus } from "@/lib/pg";
import { aturTulisBalik, kembaliSemua, pindahSemua, samakanSheets, uji } from "@/lib/migrasi";

// Copying every table can take a while (Sheets reads + Neon writes).
export const maxDuration = 300;

export async function GET() {
  return handle(async () => {
    await apiUser(["admin"]);
    if (!dbUrl()) throw new HttpError(400, "DATABASE_URL belum diisi di Vercel");
    return NextResponse.json({ status: await semuaStatus() });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const me = await apiUser(["admin"]);
    if (!dbUrl()) throw new HttpError(400, "DATABASE_URL belum diisi di Vercel");
    const b = (await req.json().catch(() => ({}))) as { aksi?: string; paksa?: boolean; nyala?: boolean };
    const oleh = me.email;
    try {
      switch (b.aksi) {
        case "uji":
          return NextResponse.json({ ok: true, ...(await uji()) });
        case "pindah":
          return NextResponse.json(await pindahSemua(oleh, b.paksa === true));
        case "samakan":
          return NextResponse.json({ ok: true, hasil: await samakanSheets() });
        case "kembali":
          return NextResponse.json({ ok: true, hasil: await kembaliSemua(oleh) });
        case "tulis_balik":
          await aturTulisBalik(b.nyala === true, oleh);
          return NextResponse.json({ ok: true });
        default:
          throw new HttpError(400, "Aksi tidak dikenal");
      }
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error("[migrasi]", e);
      throw new HttpError(500, `Gagal: ${e instanceof Error ? e.message : String(e)}`);
    }
  });
}
