import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { validPoligon } from "@/lib/absensi/geo";
import { rapikanShift } from "@/lib/absensi/jadwal";
import { absensiSiap, bacaPengaturan, catatLog, instalasiOf, simpanPengaturan, slugInstalasi } from "@/lib/absensi/store";

// POST { instalasi?, nama?, area?: [[lat,lng],...], shift?: Shift[], hari_kerja? }: admin edits one installation.
// New installations are made the same way: pick a new code and save its settings.
export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser(["admin"]);
    if (!absensiSiap()) throw new HttpError(503, "Sambungkan database dulu (DATABASE_URL).");
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const ins = slugInstalasi(String(b.instalasi ?? "")) || instalasiOf(user);
    const lama = await bacaPengaturan(ins);
    const baru = { ...lama, diubah_oleh: user.id, diubah_pada: new Date().toISOString() };
    if (b.area !== undefined) {
      if (!validPoligon(b.area)) throw new HttpError(400, "Area harus punya minimal 3 titik");
      baru.area = (b.area as [number, number][]).map(([a, c]) => [+a.toFixed(6), +c.toFixed(6)] as [number, number]);
    }
    if (b.nama !== undefined) baru.nama = String(b.nama).trim().slice(0, 60);
    if (b.hari_kerja !== undefined) baru.hari_kerja = [5, 6, 7].includes(Number(b.hari_kerja)) ? Number(b.hari_kerja) : null;
    if (b.shift !== undefined) {
      const s = rapikanShift(b.shift);
      if (!s) throw new HttpError(400, "Jam shift tidak valid (format JJ:MM, kode unik, minimal satu aktif)");
      baru.shift = s;
    }
    await simpanPengaturan(ins, baru);
    await catatLog(ins, {
      user_id: "", absensi_id: null, pengajuan_id: null, aktor_id: user.id,
      aksi: "ubah_pengaturan", sebelum: lama, sesudah: baru, alasan: "",
    });
    return NextResponse.json({ ok: true });
  });
}
