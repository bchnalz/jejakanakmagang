import { NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, insert, newId, nowIso } from "@/lib/db";
import { cleanKegiatan } from "@/lib/validate";
import { cekPemilik, idKlien } from "@/lib/offline-server";

export async function POST(req: Request) {
  return handle(async () => {
    const user = await apiUser(["magang", "admin"]);
    cekPemilik(req, user);
    const body = await req.json();
    const data = cleanKegiatan(body);
    // Offline queue: the entry carries its own id, so a retry after a lost
    // response returns the saved entry instead of adding a second one.
    const id = idKlien(body.id);
    if (id) {
      const ada = (await all("kegiatan", true)).find((r) => r.id === id);
      if (ada) {
        if (ada.user_id !== user.id) throw new HttpError(409, "ID kegiatan sudah dipakai");
        return NextResponse.json({ ok: true, kegiatan: ada, ulang: true });
      }
    }
    const row = await insert("kegiatan", {
      id: id ?? newId(),
      user_id: user.id,
      ...data,
      dibuat_pada: nowIso(),
      diubah_pada: nowIso(),
    });
    return NextResponse.json({ ok: true, kegiatan: row });
  });
}
