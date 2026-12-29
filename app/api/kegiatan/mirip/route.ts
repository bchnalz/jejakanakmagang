import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { cekMirip } from "@/lib/mirip-server";
import { isDate } from "@/lib/week";

/** Before saving: does this description look copied from another intern's report? Never blocks. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser(["magang"]);
    const b = await req.json().catch(() => ({}));
    const tanggal = String(b.tanggal ?? "");
    const uraian = String(b.uraian ?? "").slice(0, 5000);
    if (!isDate(tanggal)) throw new HttpError(400, "Tanggal tidak valid");
    const id = typeof b.id === "string" ? b.id : undefined;
    return NextResponse.json(await cekMirip(user.id, tanggal, uraian, id));
  });
}
