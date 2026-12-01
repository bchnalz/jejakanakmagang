import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, find, insert, newId, nowIso } from "@/lib/db";
import { folderPath, uploadFile } from "@/lib/drive";
import { mondayOf } from "@/lib/week";

const MAX_FOTO = 4;
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const form = await req.formData();
    const kegiatanId = String(form.get("kegiatan_id") ?? "");
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "File foto tidak ada");
    if (!file.type.startsWith("image/")) throw new HttpError(400, "File harus berupa gambar");
    if (file.size > MAX_BYTES) throw new HttpError(400, "Foto terlalu besar (maks. 4 MB)");

    const k = await find("kegiatan", (r) => r.id === kegiatanId);
    if (!k) throw new HttpError(404, "Kegiatan tidak ditemukan");
    if (k.user_id !== user.id && user.peran !== "admin") throw new HttpError(403, "Bukan kegiatanmu");

    const existing = (await all("foto", true)).filter((f) => f.kegiatan_id === k.id);
    if (existing.length >= MAX_FOTO) throw new HttpError(400, `Maksimal ${MAX_FOTO} foto per kegiatan`);

    const owner = (await find("users", (u) => u.id === k.user_id))!;
    const parent = await folderPath([`${owner.nama} (${owner.id})`, `Minggu ${mondayOf(k.tanggal)}`]);
    const id = newId();
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const driveId = await uploadFile(parent, `${k.tanggal}_${id}.${ext}`, file.type, Buffer.from(await file.arrayBuffer()));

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
