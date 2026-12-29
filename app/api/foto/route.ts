import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { cari, find, insert, newId, nowIso } from "@/lib/db";
import { folderPath, uploadFile } from "@/lib/drive";
import { mondayOf } from "@/lib/week";
import { readImage } from "@/lib/upload";
import { cekPemilik, idKlien } from "@/lib/offline-server";

const MAX_FOTO = 4;
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const form = await req.formData();
    // Offline queue: a photo carries its own id, so a retry never uploads it twice.
    const idFoto = idKlien(form.get("id"));
    const kegiatanId = String(form.get("kegiatan_id") ?? "");
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "File foto tidak ada");
    const img = await readImage(file, MAX_BYTES);

    const [k] = kegiatanId ? await cari("kegiatan", { id: kegiatanId }, { fresh: true }) : [];
    if (!k) throw new HttpError(404, "Kegiatan tidak ditemukan");
    if (k.user_id !== user.id && user.peran !== "admin") throw new HttpError(403, "Bukan kegiatanmu");
    cekPemilik(req, user);

    if (idFoto) {
      const [ada] = await cari("foto", { id: idFoto }, { fresh: true });
      if (ada) {
        if (ada.kegiatan_id !== k.id) throw new HttpError(409, "ID foto sudah dipakai");
        return NextResponse.json({ ok: true, foto: ada, ulang: true });
      }
    }

    const existing = await cari("foto", { kegiatan_id: k.id }, { fresh: true });
    if (existing.length >= MAX_FOTO) throw new HttpError(400, `Maksimal ${MAX_FOTO} foto per kegiatan`);

    const owner = (await find("users", (u) => u.id === k.user_id))!;
    const parent = await folderPath([`${owner.nama} (${owner.id})`, `Minggu ${mondayOf(k.tanggal)}`]);
    const id = idFoto ?? newId();
    const driveId = await uploadFile(parent, `${k.tanggal}_${id}.${img.ext}`, img.type, img.data);

    const row = await insert("foto", {
      id,
      kegiatan_id: k.id,
      user_id: k.user_id,
      drive_file_id: driveId,
      keterangan: String(form.get("keterangan") ?? "").slice(0, 200),
      urutan: String(existing.length + 1),
      dibuat_pada: nowIso(),
    });
    return NextResponse.json({ ok: true, foto: row });
  });
}
