import { NextResponse } from "next/server";
import { apiUser, handle } from "@/lib/auth";
import { DEFAULT_SETTINGS, setSetting } from "@/lib/db";
import { JAM_PILIHAN } from "@/lib/pengingat";

export async function POST(req: Request) {
  return handle(async () => {
    await apiUser(["admin"]);
    const b = await req.json();
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (b[k] === undefined) continue;
      let v = String(b[k]).trim().slice(0, 200);
      if (k === "ukuran_kertas" && !["B5", "A4"].includes(v)) v = "B5";
      if (k === "hari_kerja" && !["5", "6"].includes(v)) v = "6";
      if ((k === "pustaka_publik" || k === "pustaka_publik_index") && v !== "1") v = "0";
      if (k === "jam_pengingat" && v !== "" && !JAM_PILIHAN.includes(v)) v = DEFAULT_SETTINGS.jam_pengingat;
      if (k === "ringkasan_mingguan" && !["ya", "tidak"].includes(v)) v = "ya";
      await setSetting(k, v);
    }
    return NextResponse.json({ ok: true });
  });
}
