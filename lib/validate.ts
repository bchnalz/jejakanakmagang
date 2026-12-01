import { HttpError } from "./auth";
import { isDate } from "./week";

export const MAX_RUANGAN = 60;

/**
 * One short line of plain text: control characters and line breaks become spaces,
 * runs of spaces collapse, and the length is capped. Cells are written with
 * valueInputOption RAW, so a leading "=" is stored as text, never as a formula.
 */
export function satuBaris(v: unknown, max: number): string {
  return String(v ?? "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export function cleanKegiatan(b: Record<string, unknown>) {
  const tanggal = String(b.tanggal ?? "");
  const uraian = String(b.uraian ?? "").trim();
  const jam = (v: unknown) => (/^\d{2}:\d{2}$/.test(String(v ?? "")) ? String(v) : "");
  if (!isDate(tanggal)) throw new HttpError(400, "Tanggal tidak valid");
  if (!uraian) throw new HttpError(400, "Uraian kegiatan wajib diisi");
  if (uraian.length > 5000) throw new HttpError(400, "Uraian terlalu panjang (maks. 5000 huruf)");
  return {
    tanggal,
    uraian,
    jam_mulai: jam(b.jam_mulai),
    jam_selesai: jam(b.jam_selesai),
    kategori: String(b.kategori ?? "").trim().slice(0, 60),
    ruangan: satuBaris(b.ruangan, MAX_RUANGAN),
  };
}
