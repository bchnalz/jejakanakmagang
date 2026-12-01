import { apiUser, handle, HttpError } from "@/lib/auth";
import { find } from "@/lib/db";
import { downloadFile } from "@/lib/drive";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await apiUser();
    const { id } = await params;
    const s = await find("stiker", (r) => r.id === id);
    if (!s) throw new HttpError(404, "Stiker tidak ditemukan");
    const { data, mimeType } = await downloadFile(s.drive_file_id);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": mimeType, "Cache-Control": "private, max-age=2592000, immutable" },
    });
  });
}
