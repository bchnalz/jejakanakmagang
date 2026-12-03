import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/auth";
import { putuskan } from "@/lib/absensi/layanan";

// PATCH { setuju: boolean, catatan? }: mentor or admin decides a request.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await apiUser(["pembimbing", "admin"]);
    const { id } = await params;
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ ok: true, ...(await putuskan(user, id, b)) });
  });
}
