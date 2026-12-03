import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { find, nowIso, update, type User } from "@/lib/db";
import { cleanProfil } from "@/lib/validate";
import { cekPembimbing } from "@/lib/data";
import { slugInstalasi } from "@/lib/absensi/store";

const STATUS = ["menunggu", "aktif", "ditolak", "nonaktif"];
const PERAN = ["magang", "pembimbing", "admin"];

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const admin = await apiUser(["admin"]);
    const { id } = await params;
    const target = await find("users", (u) => u.id === id);
    if (!target) throw new HttpError(404, "Pengguna tidak ditemukan");
    const b = await req.json();
    const patch: Partial<User> = {};
    if (b.status !== undefined) {
      if (!STATUS.includes(b.status)) throw new HttpError(400, "Status tidak valid");
      patch.status = b.status;
      if (b.status === "aktif" && target.status !== "aktif") {
        patch.disetujui_oleh = admin.email;
        patch.disetujui_pada = nowIso();
      }
    }
    if (b.peran !== undefined) {
      if (!PERAN.includes(b.peran)) throw new HttpError(400, "Peran tidak valid");
      patch.peran = b.peran;
    }
    if (b.pembimbing_id !== undefined) {
      const pid = String(b.pembimbing_id);
      if (pid === target.id) throw new HttpError(400, "Pembimbing tidak boleh dirinya sendiri");
      patch.pembimbing_id = pid ? await cekPembimbing(pid) : "";
    }
    if (b.instalasi !== undefined) patch.instalasi = slugInstalasi(String(b.instalasi));
    // Profile details (name, school, …) use the same rules as the person's own edit.
    Object.assign(patch, cleanProfil(b, patch.peran ?? target.peran, target));
    if (target.id === admin.id && (patch.status && patch.status !== "aktif" || patch.peran && patch.peran !== "admin")) {
      throw new HttpError(400, "Tidak bisa menonaktifkan atau menurunkan akun admin sendiri");
    }
    const row = await update("users", id, patch);
    return NextResponse.json({ ok: true, user: row && { id: row.id } });
  });
}
