import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { find, nowIso, update, type User } from "@/lib/db";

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
    if (b.pembimbing_id !== undefined) patch.pembimbing_id = String(b.pembimbing_id).slice(0, 40);
    if (target.id === admin.id && (patch.status && patch.status !== "aktif" || patch.peran && patch.peran !== "admin")) {
      throw new HttpError(400, "Tidak bisa menonaktifkan atau menurunkan akun admin sendiri");
    }
    const row = await update("users", id, patch);
    return NextResponse.json({ ok: true, user: row });
  });
}
