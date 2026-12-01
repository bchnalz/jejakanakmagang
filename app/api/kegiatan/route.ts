import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { insert, newId, nowIso } from "@/lib/db";
import { cleanKegiatan } from "@/lib/validate";

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser(["magang", "admin"]);
    const data = cleanKegiatan(await req.json());
    const row = await insert("kegiatan", {
      id: newId(),
      user_id: user.id,
      ...data,
      dibuat_pada: nowIso(),
      diubah_pada: nowIso(),
    });
    return NextResponse.json({ ok: true, kegiatan: row });
  });
}
