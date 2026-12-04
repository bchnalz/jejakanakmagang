// Shift schedules and the rules for check-in/check-out times.
// Pure functions (no I/O), shared by the server and the Beranda card.
// All clock times are WIB (UTC+7, no daylight saving).

/** Hours on one day. */
export type Jam = { masuk: string; pulang: string };
/**
 * `masuk`/`pulang` are the usual hours. `hari` overrides them on some weekdays,
 * keyed "0" = Senin … "6" = Minggu (e.g. Normal ends earlier on Friday and Saturday).
 */
export type Shift = { kode: string; nama: string; masuk: string; pulang: string; aktif: boolean; hari?: Record<string, Jam> };

export const NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

/** Normal's Friday and Saturday hours at RSUD Sidoarjo (user, 2026-12-04). */
export const HARI_NORMAL_AWAL: Record<string, Jam> = { "4": { masuk: "07:30", pulang: "11:30" }, "5": { masuk: "07:00", pulang: "12:30" } };

export const SHIFT_AWAL: Shift[] = [
  { kode: "normal", nama: "Normal", masuk: "07:00", pulang: "14:15", aktif: true, hari: HARI_NORMAL_AWAL },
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

export const lewatTengahMalam = (s: Jam) => s.pulang <= s.masuk;

/** 0 = Senin … 6 = Minggu for a date "YYYY-MM-DD". */
export const indeksHari = (tanggal: string) => (new Date(`${tanggal}T00:00:00Z`).getUTCDay() + 6) % 7;

/** The hours of a shift that starts on `tanggal` (a weekday override, else the usual hours). */
export function jamHari(s: Pick<Shift, "masuk" | "pulang" | "hari">, tanggal: string): Jam {
  const h = s.hari?.[String(indeksHari(tanggal))];
  return h && isJam(h.masuk) && isJam(h.pulang) ? { masuk: h.masuk, pulang: h.pulang } : { masuk: s.masuk, pulang: s.pulang };
}

/** "07.00–14.15 · Jum 07.30–11.30 · Sab 07.00–12.30" for labels. */
export function teksJam(s: Pick<Shift, "masuk" | "pulang" | "hari">): string {
  const f = (j: Jam) => `${j.masuk.replace(":", ".")}–${j.pulang.replace(":", ".")}`;
  const lain = Object.entries(s.hari ?? {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([k, j]) => `${NAMA_HARI[Number(k)].slice(0, 3)} ${f(j)}`);
  return [f(s), ...lain].join(" · ");
}

/** Scheduled start and end of a shift that starts on `tanggal` (night shifts end the next day). */
export function jadwalSesi(s: Pick<Shift, "masuk" | "pulang" | "hari">, tanggal: string) {
  const j = jamHari(s, tanggal);
  const masuk = waktuWib(tanggal, j.masuk);
  const pulang = waktuWib(lewatTengahMalam(j) ? geserTanggal(tanggal, 1) : tanggal, j.pulang);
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

/**
 * The shift an intern works: the one a mentor/admin assigned, if it is still active;
 * otherwise Normal; otherwise the first active shift. Lateness is always measured
 * against this shift, so an intern cannot pick a later shift to avoid being late.
 */
export function shiftMilik(daftar: Shift[], kode?: string | null): Shift | undefined {
  const aktif = daftar.filter((s) => s.aktif);
  return aktif.find((s) => s.kode === kode) ?? aktif.find((s) => s.kode === "normal") ?? aktif[0];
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
    // Weekday overrides: only valid "HH:MM" pairs for keys 0..6; anything else is dropped.
    const hari: Record<string, Jam> = {};
    if (r.hari && typeof r.hari === "object") {
      for (const [k, v] of Object.entries(r.hari as Record<string, unknown>)) {
        const j = v as Record<string, unknown> | null;
        if (/^[0-6]$/.test(k) && j && isJam(j.masuk) && isJam(j.pulang) && j.masuk !== j.pulang) hari[k] = { masuk: j.masuk, pulang: j.pulang };
      }
    }
    out.push({ kode, nama, masuk: r.masuk, pulang: r.pulang, aktif: r.aktif !== false, hari });
  }
  return out.some((s) => s.aktif) ? out : null;
}
