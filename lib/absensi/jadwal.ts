// Shift schedules and the rules for check-in/check-out times.
// Pure functions (no I/O), shared by the server and the Beranda card.
// All clock times are WIB (UTC+7, no daylight saving).

export type Shift = { kode: string; nama: string; masuk: string; pulang: string; aktif: boolean };

export const SHIFT_AWAL: Shift[] = [
  { kode: "normal", nama: "Normal", masuk: "07:00", pulang: "14:15", aktif: true },
  // Placeholder hours until the real ones are confirmed; the admin can change them.
  { kode: "pagi", nama: "Pagi", masuk: "07:00", pulang: "14:00", aktif: true },
  { kode: "sore", nama: "Sore", masuk: "14:00", pulang: "21:00", aktif: true },
  { kode: "malam", nama: "Malam", masuk: "21:00", pulang: "07:00", aktif: true },
];

/** Check-in opens this long before the shift starts. */
export const BUKA_SEBELUM_MENIT = 180;
/** Check-out is accepted until this long after the shift ends (later: ask for a correction). */
export const PULANG_SAMPAI_MENIT = 360;

const JAM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isJam = (s: unknown): s is string => typeof s === "string" && JAM_RE.test(s);

/** "2026-12-03" + "07:00" → that instant (WIB). */
export function waktuWib(tanggal: string, jam: string): Date {
  return new Date(`${tanggal}T${jam}:00+07:00`);
}

/** Date (YYYY-MM-DD) in WIB for an instant. */
export function tanggalWib(t: Date): string {
  return new Date(t.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

/** "07.05" in WIB. */
export function jamWib(t: Date | string | null | undefined): string {
  if (!t) return "";
  const d = typeof t === "string" ? new Date(t) : t;
  if (isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 7 * 3600_000).toISOString().slice(11, 16).replace(":", ".");
}

export function geserTanggal(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const lewatTengahMalam = (s: Pick<Shift, "masuk" | "pulang">) => s.pulang <= s.masuk;

/** Scheduled start and end of a shift that starts on `tanggal` (night shifts end the next day). */
export function jadwalSesi(s: Pick<Shift, "masuk" | "pulang">, tanggal: string) {
  const masuk = waktuWib(tanggal, s.masuk);
  const pulang = waktuWib(lewatTengahMalam(s) ? geserTanggal(tanggal, 1) : tanggal, s.pulang);
  return { masuk, pulang };
}

/** Whole minutes from a to b, rounded up (no tolerance: 1 second late counts as 1 minute). */
export function menitLewat(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return ms > 0 ? Math.ceil(ms / 60_000) : 0;
}

export type HasilSesi =
  | { ok: true; tanggal: string; masuk: Date; pulang: Date; terlambat: number }
  | { ok: false; pesan: string };

/**
 * Which session a check-in at `t` belongs to. A night shift that started
 * yesterday evening is still the same session after midnight.
 */
export function sesiUntukMasuk(s: Shift, t: Date): HasilSesi {
  const hariIni = tanggalWib(t);
  for (const tanggal of [hariIni, geserTanggal(hariIni, -1)]) {
    const j = jadwalSesi(s, tanggal);
    const buka = new Date(j.masuk.getTime() - BUKA_SEBELUM_MENIT * 60_000);
    if (t >= buka && t < j.pulang) return { ok: true, tanggal, masuk: j.masuk, pulang: j.pulang, terlambat: menitLewat(j.masuk, t) };
  }
  const j = jadwalSesi(s, hariIni);
  const buka = new Date(j.masuk.getTime() - BUKA_SEBELUM_MENIT * 60_000);
  if (t < buka) return { ok: false, pesan: `Absen masuk shift ${s.nama} dibuka mulai pukul ${jamWib(buka)}.` };
  return { ok: false, pesan: `Shift ${s.nama} hari ini sudah selesai (${jamWib(j.pulang)}). Ajukan koreksi kalau kamu memang masuk.` };
}

/** The shift that best fits the current time: the open shift whose start is closest to now. */
export function shiftSaranAt(daftar: Shift[], t: Date): string {
  const aktif = daftar.filter((s) => s.aktif);
  if (!aktif.length) return "";
  const normal = aktif.find((s) => s.kode === "normal");
  const cocok = aktif
    .map((s) => ({ s, r: sesiUntukMasuk(s, t) }))
    .filter((x) => x.r.ok)
    .sort((a, b) => Math.abs((a.r as { masuk: Date }).masuk.getTime() - t.getTime()) - Math.abs((b.r as { masuk: Date }).masuk.getTime() - t.getTime()));
  // Ties (e.g. Normal and Pagi both start at 07.00) go to Normal.
  const terbaik = cocok[0];
  if (terbaik && normal && cocok.some((x) => x.s.kode === "normal" && (x.r as { masuk: Date }).masuk.getTime() === (terbaik.r as { masuk: Date }).masuk.getTime())) return "normal";
  return (terbaik?.s ?? normal ?? aktif[0]).kode;
}

export function rapikanShift(v: unknown): Shift[] | null {
  if (!Array.isArray(v) || !v.length || v.length > 12) return null;
  const out: Shift[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") return null;
    const r = x as Record<string, unknown>;
    const kode = String(r.kode ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 20);
    const nama = String(r.nama ?? "").trim().slice(0, 30);
    if (!kode || !nama || !isJam(r.masuk) || !isJam(r.pulang) || r.masuk === r.pulang) return null;
    if (out.some((s) => s.kode === kode)) return null;
    out.push({ kode, nama, masuk: r.masuk, pulang: r.pulang, aktif: r.aktif !== false });
  }
  return out.some((s) => s.aktif) ? out : null;
}
