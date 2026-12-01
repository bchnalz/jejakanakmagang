import { after, NextResponse } from "next/server";
import { apiUser, handle, HttpError } from "@/lib/auth";
import { all, find, insert, newId, nowIso, remove } from "@/lib/db";
import { bersihkanCatatan, MAX_CATATAN_PER_HARI } from "@/lib/catatan";
import { mauNotif } from "@/lib/notif";
import { pushToUsers } from "@/lib/push";
import { hari, isDate, mondayOf, tanggalPendek, today } from "@/lib/week";

/**
 * A mentor or admin leaves a note on an intern's day, or toggles a "sudah dibaca" mark.
 * Body: { magang_id, tanggal, jenis: "catatan" | "dibaca", isi? }.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const me = await apiUser(["pembimbing", "admin"]);
    const b = await req.json().catch(() => ({}));
    const magangId = String(b.magang_id ?? "");
    const tanggal = String(b.tanggal ?? "");
    const jenis = String(b.jenis ?? "");
    if (!isDate(tanggal) || tanggal > today()) throw new HttpError(400, "Tanggal tidak valid");
    if (jenis !== "catatan" && jenis !== "dibaca") throw new HttpError(400, "Jenis tidak valid");
    const magang = await find("users", (u) => u.id === magangId && u.peran === "magang");
    if (!magang) throw new HttpError(404, "Anak magang tidak ditemukan");

    const hariItu = (await all("catatan")).filter((c) => c.magang_id === magangId && c.tanggal === tanggal && c.penulis_id === me.id);

    if (jenis === "dibaca") {
      // Toggle: one mark per mentor per day.
      const ada = hariItu.find((c) => c.jenis === "dibaca");
      if (ada) {
        await remove("catatan", ada.id);
        return NextResponse.json({ ok: true, dibaca: false });
      }
      await insert("catatan", { id: newId(), magang_id: magangId, tanggal, penulis_id: me.id, jenis, isi: "", dibuat_pada: nowIso() });
      return NextResponse.json({ ok: true, dibaca: true });
    }

    const isi = bersihkanCatatan(b.isi);
    if (!isi) throw new HttpError(400, "Catatan masih kosong");
    if (hariItu.filter((c) => c.jenis === "catatan").length >= MAX_CATATAN_PER_HARI) {
      throw new HttpError(429, "Sudah terlalu banyak catatan untuk hari ini");
    }
    const row = await insert("catatan", { id: newId(), magang_id: magangId, tanggal, penulis_id: me.id, jenis, isi, dibuat_pada: nowIso() });
    if (magang.status === "aktif" && mauNotif(magang, "catatan")) {
      after(() =>
        pushToUsers(
          {
            title: `Catatan dari ${me.nama.split(" ")[0]} · ${hari(tanggal)} ${tanggalPendek(tanggal)}`,
            body: isi.slice(0, 140),
            url: `/beranda?minggu=${mondayOf(tanggal)}#hari-${tanggal}`,
            tag: `catatan-${row.id}`,
          },
          [magang.id],
        ),
      );
    }
    return NextResponse.json({ ok: true, id: row.id });
  });
}
