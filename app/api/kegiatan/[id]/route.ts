import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { cari, nowIso, remove, update } from "@/lib/db";
import { trashFile } from "@/lib/drive";
import { cleanKegiatan } from "@/lib/validate";
import { cekPemilik } from "@/lib/offline-server";

type Ctx = { params: Promise<{ id: string }> };

async function own(id: string) {
  const user = await apiUser();
  // Straight from the database, not the cached table: a just-made activity must
  // never look "deleted" because a cached copy is a few seconds old.
  const [k] = await cari("kegiatan", { id }, { fresh: true });
  if (!k) throw new HttpError(404, "Kegiatan tidak ditemukan");
  if (k.user_id !== user.id && user.peran !== "admin") throw new HttpError(403, "Bukan kegiatanmu");
  return { k, user };
}

export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const { user } = await own(id);
    cekPemilik(req, user);
    const body = await req.json();
    const data = cleanKegiatan(body);
    // Offline queue: an edit made from an older copy must not silently
    // overwrite a newer one. Only checked when the client sends its base.
    if (typeof body.base_diubah_pada === "string") {
      const [now] = await cari("kegiatan", { id }, { fresh: true });
      if (!now) throw new HttpError(404, "Kegiatan tidak ditemukan");
      const sama = (Object.keys(data) as (keyof typeof data)[]).every((f) => (now[f] ?? "") === data[f]);
      // Same content already saved (a retry whose first reply got lost): done.
      if (sama) return NextResponse.json({ ok: true, kegiatan: now, ulang: true });
      if (now.diubah_pada !== body.base_diubah_pada) {
        return NextResponse.json({ error: "Kegiatan ini sudah diubah di tempat lain", konflik: true, kegiatan: now }, { status: 409 });
      }
    }
    const row = await update("kegiatan", id, { ...data, diubah_pada: nowIso() });
    return NextResponse.json({ ok: true, kegiatan: row });
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    await own(id);
    const fotos = await cari("foto", { kegiatan_id: id }, { fresh: true });
    for (const f of fotos) {
      await trashFile(f.drive_file_id);
      await remove("foto", f.id);
    }
    await remove("kegiatan", id);
    return NextResponse.json({ ok: true });
  });
}
