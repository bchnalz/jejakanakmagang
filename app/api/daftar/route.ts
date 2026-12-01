import { NextResponse } from "next/server";
import { getMe, handle, HttpError } from "@/lib/auth";
import { find, insert, newId, nowIso } from "@/lib/db";
import { env } from "@/lib/env";
import { isDate } from "@/lib/week";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await getMe();
    if (!me) throw new HttpError(401, "Belum login");
    if (me.user) throw new HttpError(400, "Email ini sudah terdaftar");
    const b = await req.json();
    const teks = (v: unknown) => String(v ?? "").trim().slice(0, 120);
    const nama = teks(b.nama);
    const peran = b.peran === "pembimbing" ? "pembimbing" : "magang";
    if (!nama) throw new HttpError(400, "Nama wajib diisi");
    let pembimbingId = "";
    if (peran === "magang" && b.pembimbing_id) {
      const p = await find("users", (u) => u.id === String(b.pembimbing_id) && (u.peran === "pembimbing" || u.peran === "admin") && u.status === "aktif");
      pembimbingId = p?.id ?? "";
    }
    if (peran === "magang") {
      if (!teks(b.sekolah)) throw new HttpError(400, "Sekolah wajib diisi");
      if (!isDate(b.tgl_mulai)) throw new HttpError(400, "Tanggal mulai magang wajib diisi");
    }
    const isAdmin = env.adminEmails.includes(me.session.email);
    const user = await insert("users", {
      id: newId(),
      email: me.session.email,
      nama,
      peran: isAdmin ? "admin" : peran,
      pembimbing_id: pembimbingId,
      sekolah: teks(b.sekolah),
      jurusan: teks(b.jurusan),
      tgl_mulai: isDate(b.tgl_mulai) ? b.tgl_mulai : "",
      tgl_selesai: isDate(b.tgl_selesai) ? b.tgl_selesai : "",
      status: isAdmin ? "aktif" : "menunggu",
      foto_url: me.session.picture ?? "",
      didaftar_pada: nowIso(),
      disetujui_oleh: isAdmin ? "otomatis" : "",
      disetujui_pada: isAdmin ? nowIso() : "",
    });
    return NextResponse.json({ ok: true, status: user.status });
  });
}
