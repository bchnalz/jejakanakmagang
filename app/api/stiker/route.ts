import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/auth";
import { all } from "@/lib/db";

export async function GET() {
  return handle(async () => {
    await apiUser();
    const list = (await all("stiker"))
      .filter((s) => s.aktif !== "tidak")
      .sort((a, b) => Number(a.urutan) - Number(b.urutan));
    return NextResponse.json({ stiker: list });
  });
}
