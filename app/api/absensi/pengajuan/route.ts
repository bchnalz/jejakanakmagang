import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { ajukan } from "@/lib/absensi/layanan";
import { absensiSiap } from "@/lib/absensi/store";

// Correction or leave request. Mentors/admins may file for an intern with { user_id, langsung: true }.
export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    if (!absensiSiap()) throw new HttpError(503, "Absensi belum diaktifkan admin.");
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ ok: true, ...(await ajukan(user, b)) });
  });
}
