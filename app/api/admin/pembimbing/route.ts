import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { updateWhere } from "@/lib/db";
import { cekPembimbing } from "@/lib/data";

/**
 * Moves every intern of one mentor to another mentor in one go
 * (for example when a mentor leaves). dari "" = interns without a mentor.
 */
export async function POST(req: Request) {
  return handle(async () => {
    await apiUser(["admin"]);
    const b = await req.json().catch(() => ({}));
    const dari = String(b.dari ?? "");
    const ke = String(b.ke ?? "");
    if (dari === ke) throw new HttpError(400, "Pilih pembimbing tujuan yang berbeda");
    const tujuan = ke ? await cekPembimbing(ke) : "";
    const n = await updateWhere(
      "users",
      (u) => u.peran === "magang" && (u.pembimbing_id ?? "") === dari && u.status !== "ditolak",
      { pembimbing_id: tujuan },
    );
    return NextResponse.json({ ok: true, dipindah: n });
  });
}
