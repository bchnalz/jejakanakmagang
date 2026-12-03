import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { absenMasuk, absenPulang } from "@/lib/absensi/layanan";
import { absensiSiap } from "@/lib/absensi/store";

// POST { jenis: "masuk" | "pulang", lat, lng, akurasi, shift?, offline?, waktu?, sesi_id? }
// The location is checked against the area on the server, never trusted from the phone.
export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser(["magang"]);
    if (!absensiSiap()) throw new HttpError(503, "Absensi belum diaktifkan admin.");
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const hasil = b.jenis === "pulang" ? await absenPulang(user, b) : b.jenis === "masuk" ? await absenMasuk(user, b) : null;
    if (!hasil) throw new HttpError(400, "Jenis absen tidak valid");
    return NextResponse.json({ ok: true, baru: hasil.baru, absen: hasil.row });
  });
}
