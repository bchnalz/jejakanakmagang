import { NextResponse } from "next/server";
import { apiUser, handle, HttpError, isStaff } from "@/lib/auth";
import { all, insert, newId, nowIso, update } from "@/lib/db";
import { folderPath, uploadFile } from "@/lib/drive";
import { readImage } from "@/lib/upload";
import { ambilKarya, bolehUbah } from "@/lib/karya";
import { MAX_GAMBAR } from "@/lib/pustaka";

const MAX_BYTES = 4 * 1024 * 1024;
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { id } = await params;
    const k = await ambilKarya(id, true);
    if (!bolehUbah(user, k)) throw new HttpError(403, "Bukan karyamu");
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) throw new HttpError(400, "File gambar tidak ada");
    const img = await readImage(file, MAX_BYTES, "Gambar");

    const ada = (await all("karya_gambar", true)).filter((g) => g.karya_id === id);
    if (ada.length >= MAX_GAMBAR) throw new HttpError(400, `Maksimal ${MAX_GAMBAR} gambar per karya`);

    const parent = await folderPath(["Perpustakaan", `${k.judul.slice(0, 60)} (${k.id})`]);
    const gid = newId();
    const driveId = await uploadFile(parent, `${gid}.${img.ext}`, img.type, img.data);
    const urutan = ada.reduce((m, g) => Math.max(m, Number(g.urutan) || 0), 0) + 1;
    const row = await insert("karya_gambar", {
      id: gid,
      karya_id: id,
      user_id: k.user_id,
      drive_file_id: driveId,
      urutan: String(urutan),
      dibuat_pada: nowIso(),
    });
    // A new image on a published work goes back for review too.
    if (!isStaff(user) && k.status === "terbit") await update("karya", id, { status: "menunggu", diubah_pada: nowIso() });
    return NextResponse.json({ ok: true, gambar: row });
  });
}
