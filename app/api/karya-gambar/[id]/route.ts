import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { find, remove } from "@/lib/db";
import { downloadFile, trashFile } from "@/lib/drive";
import { imageResponse } from "@/lib/upload";
import { ambilKarya, bolehLihat, bolehUbah } from "@/lib/karya";

type Ctx = { params: Promise<{ id: string }> };

async function gambar(id: string) {
  const g = await find("karya_gambar", (r) => r.id === id);
  if (!g) throw new HttpError(404, "Gambar tidak ditemukan");
  return { g, k: await ambilKarya(g.karya_id) };
}

export async function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { g, k } = await gambar((await params).id);
    if (!bolehLihat(user, k)) throw new HttpError(403, "Tidak punya akses");
    const { data, mimeType } = await downloadFile(g.drive_file_id);
    return imageResponse(data, mimeType, "private, max-age=604800, immutable");
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { g, k } = await gambar((await params).id);
    if (!bolehUbah(user, k)) throw new HttpError(403, "Bukan karyamu");
    await trashFile(g.drive_file_id);
    await remove("karya_gambar", g.id);
    return NextResponse.json({ ok: true });
  });
}
