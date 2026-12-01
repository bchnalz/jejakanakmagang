import { NextResponse } from "next/server";
import { getMe, handle, HttpError } from "@/lib/auth";
import { insert, newId, nowIso } from "@/lib/db";
import { env } from "@/lib/env";
import { isDate } from "@/lib/week";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await getMe();
    if (!me) throw new HttpError(401, "Belum login");
    if (me.user) throw new HttpError(400, "Email ini sudah terdaftar");
    const b = await req.json();
    const nama = String(b.nama ?? "").trim();
    const peran = b.peran === "pembimbing" ? "pembimbing" : "magang";
    if (!nama) throw new HttpError(400, "Nama wajib diisi");
    if (peran === "magang") {
      if (!String(b.sekolah ?? "").trim()) throw new HttpError(400, "Sekolah wajib diisi");
      if (!isDate(b.tgl_mulai)) throw new HttpError(400, "Tanggal mulai magang wajib diisi");
    }
    const isAdmin = env.adminEmails.includes(me.session.email);
    const user = await insert("users", {
      id: newId(),
      email: me.session.email,
      nama,
      peran: isAdmin ? "admin" : peran,
      pembimbing_id: peran === "magang" ? String(b.pembimbing_id ?? "") : "",
      sekolah: String(b.sekolah ?? "").trim(),
      jurusan: String(b.jurusan ?? "").trim(),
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
