import { HttpError } from "./auth";
import { isDate } from "./week";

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
  };
}
