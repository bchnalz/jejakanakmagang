import { NextResponse, after } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { nowIso, update } from "@/lib/db";
import { ambilKarya } from "@/lib/karya";
import { satuBaris } from "@/lib/validate";
import { pushToUsers } from "@/lib/push";

type Ctx = { params: Promise<{ id: string }> };

/** Mentors and admins publish a work, or send it back (also takes a published one down) with a note. */
export async function POST(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser(["pembimbing", "admin"]);
    const { id } = await params;
    const k = await ambilKarya(id, true);
    const b = await req.json();
    const aksi = b.aksi === "terbitkan" ? "terbit" : b.aksi === "tolak" ? "ditolak" : null;
    if (!aksi) throw new HttpError(400, "Aksi tidak dikenal");
    const catatan = satuBaris(b.catatan, 500);
    if (aksi === "ditolak" && !catatan) throw new HttpError(400, "Tulis alasannya supaya pembuat karya tahu apa yang perlu diperbaiki");
    const row = await update("karya", id, {
      status: aksi,
      catatan_tinjau: aksi === "ditolak" ? catatan : "",
      ditinjau_oleh: user.id,
      ditinjau_pada: nowIso(),
      // Taken down or sent back: also off the public page.
      ...(aksi === "ditolak" ? { tampil_publik: "", publik_oleh: "", publik_pada: "" } : {}),
    });
    if (k.user_id !== user.id) {
      after(() =>
        pushToUsers(
          aksi === "terbit"
            ? { title: "Karyamu terbit di Perpustakaan", body: k.judul, url: `/perpustakaan/${id}`, tag: `karya-${id}` }
            : { title: "Karyamu perlu diperbaiki", body: `${k.judul}: ${catatan}`.slice(0, 140), url: `/perpustakaan/${id}`, tag: `karya-${id}` },
          [k.user_id],
        ),
      );
    }
    return NextResponse.json({ ok: true, karya: row });
  });
}
