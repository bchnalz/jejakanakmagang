import { apiUser, handle, HttpError } from "@/lib/auth";
import { find } from "@/lib/db";
import { downloadFile } from "@/lib/drive";
import { imageResponse } from "@/lib/upload";

/** Uploaded profile photos. Every active member may see them (they appear in chat). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await apiUser();
    const { id } = await params;
    const u = await find("users", (r) => r.id === id);
    if (!u?.foto_drive_id) throw new HttpError(404, "Foto tidak ditemukan");
    const { data, mimeType } = await downloadFile(u.foto_drive_id);
    // The URL carries a version (?v=…) that changes with each upload, so a long cache is safe.
    return imageResponse(data, mimeType, "private, max-age=2592000, immutable");
  });
}
