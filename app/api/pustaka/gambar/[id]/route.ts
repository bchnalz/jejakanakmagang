import { find } from "@/lib/db";
import { downloadFile } from "@/lib/drive";
import { imageResponse } from "@/lib/upload";
import { bolehDiindeks, publikAktif, tampilPublik } from "@/lib/publik";

type Ctx = { params: Promise<{ id: string }> };

const tidakAda = () => new Response("Tidak ditemukan", { status: 404, headers: { "X-Robots-Tag": "noindex" } });

/**
 * Image of a work on the public page. No login, so every request checks that the
 * page is on and that this exact work is chosen for it. Browser-only caching
 * (private), so hiding a work is not undone by a shared cache.
 */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    if (!(await publikAktif())) return tidakAda();
    const g = await find("karya_gambar", (r) => r.id === id);
    const k = g ? await find("karya", (r) => r.id === g.karya_id) : undefined;
    if (!g || !k || !tampilPublik(k)) return tidakAda();
    const { data, mimeType } = await downloadFile(g.drive_file_id);
    const res = imageResponse(data, mimeType, "private, max-age=600");
    if (!(await bolehDiindeks())) res.headers.set("X-Robots-Tag", "noindex");
    return res;
  } catch (e) {
    console.error(e);
    return tidakAda();
  }
}
