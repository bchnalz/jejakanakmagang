import { HttpError } from "./auth";
import { isDate } from "./week";
import { JENIS, KATEGORI_KARYA, MAX_ANGKATAN, MAX_ISI, MAX_JUDUL, MAX_RINGKASAN, youtubeId, type Jenis } from "./pustaka";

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

/**
 * Profile fields a person may change (also used by admins editing someone else).
 * Only keys present in the body are returned, so a partial form leaves the rest alone.
 * Interns need a school and a start date; the end date may not come before the start.
 */
export function cleanProfil(b: Record<string, unknown>, peran: string, current: { tgl_mulai: string; tgl_selesai: string }) {
  const out: { nama?: string; sekolah?: string; jurusan?: string; tgl_mulai?: string; tgl_selesai?: string } = {};
  if (b.nama !== undefined) {
    out.nama = satuBaris(b.nama, 80);
    if (!out.nama) throw new HttpError(400, "Nama wajib diisi");
  }
  if (peran === "magang") {
    if (b.sekolah !== undefined) {
      out.sekolah = satuBaris(b.sekolah, 120);
      if (!out.sekolah) throw new HttpError(400, "Sekolah wajib diisi");
    }
    if (b.jurusan !== undefined) out.jurusan = satuBaris(b.jurusan, 120);
    if (b.tgl_mulai !== undefined) {
      if (!isDate(String(b.tgl_mulai))) throw new HttpError(400, "Tanggal mulai magang wajib diisi");
      out.tgl_mulai = String(b.tgl_mulai);
    }
    if (b.tgl_selesai !== undefined) {
      const v = String(b.tgl_selesai ?? "");
      if (v && !isDate(v)) throw new HttpError(400, "Tanggal selesai tidak valid");
      out.tgl_selesai = v;
    }
    const mulai = out.tgl_mulai ?? current.tgl_mulai;
    const selesai = out.tgl_selesai ?? current.tgl_selesai;
    if (mulai && selesai && selesai < mulai) throw new HttpError(400, "Tanggal selesai tidak boleh sebelum tanggal mulai");
  }
  return out;
}

/**
 * Multi-line text (an article, a story behind a work): keeps line breaks and tabs,
 * drops other control and invisible characters, trims and caps the length.
 */
export function teksPanjang(v: unknown, max: number): string {
  return String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim()
    .slice(0, max)
    .trim();
}

/**
 * A library entry as sent by the form. The author must confirm the permission and
 * privacy statements every time they submit (also on edits).
 */
export function cleanKarya(b: Record<string, unknown>) {
  const jenis = JENIS.some((j) => j.id === b.jenis) ? (b.jenis as Jenis) : null;
  if (!jenis) throw new HttpError(400, "Pilih jenis karya: tulisan, gambar, atau video");
  const judul = satuBaris(b.judul, MAX_JUDUL);
  if (!judul) throw new HttpError(400, "Judul karya wajib diisi");
  const kategori = (KATEGORI_KARYA as readonly string[]).includes(String(b.kategori)) ? String(b.kategori) : "";
  const isi = teksPanjang(b.isi, MAX_ISI);
  if (String(b.isi ?? "").length > MAX_ISI + 500) throw new HttpError(400, `Isi terlalu panjang (maks. ${MAX_ISI} huruf)`);
  if (jenis === "tulisan" && !isi) throw new HttpError(400, "Isi tulisan wajib diisi");
  const link = String(b.youtube ?? "").trim();
  const yt = link ? youtubeId(link) : null;
  if (link && !yt) throw new HttpError(400, "Link video harus link YouTube, misalnya https://youtu.be/…");
  if (jenis === "video" && !yt) throw new HttpError(400, "Tempel link YouTube untuk karya video");
  if (b.setuju !== true) throw new HttpError(400, "Centang semua pernyataan izin dan privasi sebelum mengirim");
  return {
    jenis,
    judul,
    kategori,
    angkatan: satuBaris(b.angkatan, MAX_ANGKATAN),
    ringkasan: satuBaris(b.ringkasan, MAX_RINGKASAN),
    isi,
    youtube_id: yt ?? "",
    // Optional consent to the public page. Only sent while that page is switched on;
    // when it is missing the stored answer stays as it was.
    ...(typeof b.izin_publik === "boolean" ? { izin_publik: b.izin_publik ? "ya" : "" } : {}),
  };
}
