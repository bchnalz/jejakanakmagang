import "server-only";
import { all, cari } from "./db";
import { addDays } from "./week";

export const MAX_CATATAN = 500;
export const MAX_CATATAN_PER_HARI = 10; // per author, per intern, per day

export type CatatanTampil = {
  id: string;
  tanggal: string;
  jenis: "catatan" | "dibaca";
  isi: string;
  penulis_id: string;
  penulis_nama: string;
  dibuat_pada: string;
};

/** Notes and "sudah dibaca" marks on one intern's week, oldest first, with the author's name. */
export async function catatanMinggu(magangId: string, monday: string): Promise<CatatanTampil[]> {
  const end = addDays(monday, 6);
  const [rows, users] = await Promise.all([
    cari("catatan", { magang_id: magangId, tanggal: { dari: monday, sampai: end } }),
    all("users"),
  ]);
  const nama = new Map(users.map((u) => [u.id, u.nama]));
  return rows
    .filter((c) => c.magang_id === magangId && c.tanggal >= monday && c.tanggal <= end && (c.jenis === "catatan" || c.jenis === "dibaca"))
    .sort((a, b) => a.dibuat_pada.localeCompare(b.dibuat_pada))
    .map((c) => ({
      id: c.id,
      tanggal: c.tanggal,
      jenis: c.jenis as CatatanTampil["jenis"],
      isi: c.isi,
      penulis_id: c.penulis_id,
      penulis_nama: nama.get(c.penulis_id) ?? "Pembimbing",
      dibuat_pada: c.dibuat_pada,
    }));
}

/**
 * A short multi-line note: control characters go (line breaks stay, at most two in a row),
 * spaces collapse, and the length is capped. Written RAW, so "=" is never a formula.
 */
export function bersihkanCatatan(v: unknown): string {
  return String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CATATAN)
    .trim();
}
