import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, find, nowIso, remove, update } from "@/lib/db";
import { trashFile } from "@/lib/drive";
import { cleanKegiatan } from "@/lib/validate";

type Ctx = { params: Promise<{ id: string }> };

async function own(id: string) {
  const user = await apiUser();
  const k = await find("kegiatan", (r) => r.id === id);
  if (!k) throw new HttpError(404, "Kegiatan tidak ditemukan");
  if (k.user_id !== user.id && user.peran !== "admin") throw new HttpError(403, "Bukan kegiatanmu");
  return k;
}

export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    await own(id);
    const data = cleanKegiatan(await req.json());
    const row = await update("kegiatan", id, { ...data, diubah_pada: nowIso() });
    return NextResponse.json({ ok: true, kegiatan: row });
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    await own(id);
    const fotos = (await all("foto", true)).filter((f) => f.kegiatan_id === id);
    for (const f of fotos) {
      await trashFile(f.drive_file_id);
      await remove("foto", f.id);
    }
    await remove("kegiatan", id);
    return NextResponse.json({ ok: true });
  });
}
