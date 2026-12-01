import { NextResponse, after } from "next/server";
import { apiUser, handle, isStaff } from "@/lib/auth";
import { insert, newId, nowIso } from "@/lib/db";
import { cleanKarya } from "@/lib/validate";
import { kabariPeninjau } from "@/lib/karya";

/** Share a new work. Interns' works wait for a mentor or admin; staff publish directly. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser();
    const data = cleanKarya(await req.json());
    const staff = isStaff(user);
    const now = nowIso();
    const row = await insert("karya", {
      id: newId(),
      user_id: user.id,
      ...data,
      status: staff ? "terbit" : "menunggu",
      ditinjau_oleh: staff ? user.id : "",
      ditinjau_pada: staff ? now : "",
      persetujuan_pada: now,
      dibuat_pada: now,
      diubah_pada: now,
    });
    if (!staff) after(() => kabariPeninjau(row.id, user.nama, data.judul));
    return NextResponse.json({ ok: true, karya: row });
  });
}
