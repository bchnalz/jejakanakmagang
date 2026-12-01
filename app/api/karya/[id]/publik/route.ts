import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { nowIso, update } from "@/lib/db";
import { ambilKarya } from "@/lib/karya";
import { publikAktif } from "@/lib/publik";

type Ctx = { params: Promise<{ id: string }> };

/** Admins only: show a work on the public page, or take it off. */
export async function POST(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser(["admin"]);
    const { id } = await params;
    const b = await req.json().catch(() => ({}));
    if (typeof b.tampil !== "boolean") throw new HttpError(400, "Pilih tampilkan atau sembunyikan");
    const k = await ambilKarya(id, true);
    if (b.tampil) {
      if (!(await publikAktif())) throw new HttpError(400, "Halaman publik sedang mati. Nyalakan dulu di Admin → Pengaturan.");
      if (k.status !== "terbit") throw new HttpError(400, "Hanya karya yang sudah terbit yang bisa ditampilkan publik");
      if (k.izin_publik !== "ya") throw new HttpError(400, "Pembuat karya belum mengizinkan karyanya tampil di halaman publik");
    }
    const row = await update("karya", id, b.tampil
      ? { tampil_publik: "ya", publik_oleh: user.id, publik_pada: nowIso() }
      : { tampil_publik: "", publik_oleh: "", publik_pada: "" });
    return NextResponse.json({ ok: true, tampil: row?.tampil_publik === "ya" });
  });
}
