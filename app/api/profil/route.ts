import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/auth";
import { update } from "@/lib/db";
import { cleanProfil } from "@/lib/validate";

/** A signed-in member edits their OWN profile. Role, status and mentor are admin-only (see /api/admin/users). */
export async function PATCH(req: Request) {
  return handle(async () => {
    const me = await apiUser();
    const b = await req.json().catch(() => ({}));
    const patch = cleanProfil(b, me.peran, me);
    const row = await update("users", me.id, patch);
    return NextResponse.json({ ok: true, user: row && { nama: row.nama } });
  });
}
