import { NextResponse, after } from "next/server";
import { apiUser, handle, HttpError, isStaff } from "@/lib/auth";
import { all, nowIso, remove, update } from "@/lib/db";
import { trashFile } from "@/lib/drive";
import { cleanKarya } from "@/lib/validate";
import { ambilKarya, bolehUbah, kabariPeninjau } from "@/lib/karya";

type Ctx = { params: Promise<{ id: string }> };

/** Edit a work. An intern's edit sends it back for review, so nothing changes in public unseen. */
export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { id } = await params;
    const k = await ambilKarya(id, true);
    if (!bolehUbah(user, k)) throw new HttpError(403, "Bukan karyamu");
    const data = cleanKarya(await req.json());
    const now = nowIso();
    const staff = isStaff(user);
    const izin = data.izin_publik ?? k.izin_publik;
    // The public page shows only what an admin chose for this exact content:
    // an intern's edit, or consent taken back, takes the work off it.
    const lepasPublik = !staff || izin !== "ya" ? { tampil_publik: "", publik_oleh: "", publik_pada: "" } : {};
    const row = await update("karya", id, {
      ...data,
      ...lepasPublik,
      ...(staff ? {} : { status: "menunggu", catatan_tinjau: "", ditinjau_oleh: "", ditinjau_pada: "" }),
      persetujuan_pada: now,
      diubah_pada: now,
    });
    if (!staff) after(() => kabariPeninjau(id, user.nama, data.judul));
    return NextResponse.json({ ok: true, karya: row });
  });
}

/** Withdraw a work: the row goes and its images move to the Drive trash. */
export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await apiUser();
    const { id } = await params;
    const k = await ambilKarya(id, true);
    if (!bolehUbah(user, k)) throw new HttpError(403, "Bukan karyamu");
    const gambar = (await all("karya_gambar", true)).filter((g) => g.karya_id === id);
    for (const g of gambar) {
      await trashFile(g.drive_file_id);
      await remove("karya_gambar", g.id);
    }
    await remove("karya", id);
    return NextResponse.json({ ok: true });
  });
}
