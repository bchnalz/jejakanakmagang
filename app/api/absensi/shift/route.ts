import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/auth";
import { aturShift } from "@/lib/absensi/layanan";

// PATCH { user_id, shift }: mentor or admin sets an intern's assigned shift.
export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await apiUser(["pembimbing", "admin"]);
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ ok: true, ...(await aturShift(user, b)) });
  });
}
