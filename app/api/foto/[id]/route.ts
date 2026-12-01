import { NextResponse } from "next/server";
import { apiUser, canView, handle, HttpError } from "@/lib/auth";
import { find, remove } from "@/lib/db";
import { downloadFile, trashFile } from "@/lib/drive";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { id } = await params;
    const f = await find("foto", (r) => r.id === id);
    if (!f) throw new HttpError(404, "Foto tidak ditemukan");
    if (!canView(user, f.user_id)) throw new HttpError(403, "Tidak punya akses");
    const { data, mimeType } = await downloadFile(f.drive_file_id);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": mimeType, "Cache-Control": "private, max-age=604800, immutable" },
    });
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { id } = await params;
    const f = await find("foto", (r) => r.id === id);
    if (!f) throw new HttpError(404, "Foto tidak ditemukan");
    if (f.user_id !== user.id && user.peran !== "admin") throw new HttpError(403, "Bukan fotomu");
    await trashFile(f.drive_file_id);
    await remove("foto", id);
    return NextResponse.json({ ok: true });
  });
}
