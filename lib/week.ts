// Date helpers. All dates are "YYYY-MM-DD" strings in Indonesian local time.

const TZ = "Asia/Jakarta";

export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function parse(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: string, n: number): string {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fmt(x);
}

/** Monday of the week that contains `d`. */
export function mondayOf(d: string): string {
  const x = parse(d);
  const dow = (x.getUTCDay() + 6) % 7; // 0 = Senin
  return addDays(d, -dow);
}

export function weekDays(monday: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(monday, i));
}

export function isDate(d: string | null | undefined): d is string {
  return !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(parse(d).getTime());
}

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function hari(d: string) {
  return HARI[parse(d).getUTCDay()];
}

export function tanggalPanjang(d: string) {
  const x = parse(d);
  return `${x.getUTCDate()} ${BULAN[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
}

export function tanggalPendek(d: string) {
  const x = parse(d);
  return `${x.getUTCDate()} ${BULAN[x.getUTCMonth()].slice(0, 3)}`;
}

/** Week number counted from the internship start date (Minggu ke-1 = first week). */
export function mingguKe(monday: string, tglMulai: string): number | null {
  if (!isDate(tglMulai)) return null;
  const start = mondayOf(tglMulai);
  const diff = (parse(monday).getTime() - parse(start).getTime()) / (7 * 864e5);
  return Math.round(diff) + 1;
}

export function rentang(monday: string, count: number) {
  return `${tanggalPendek(monday)} – ${tanggalPanjang(addDays(monday, count - 1))}`;
}

// ---------- Months ("YYYY-MM") ----------

export function isBulan(b: string | null | undefined): b is string {
  return !!b && /^\d{4}-(0[1-9]|1[0-2])$/.test(b);
}

/** First and last day of a month. */
export function batasBulan(b: string): [string, string] {
  const [y, m] = b.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [`${b}-01`, `${b}-${String(last).padStart(2, "0")}`];
}

export function namaBulan(b: string) {
  const [y, m] = b.split("-").map(Number);
  return `${BULAN[m - 1]} ${y}`;
}

export function geserBulan(b: string, n: number): string {
  const [y, m] = b.split("-").map(Number);
  const x = new Date(Date.UTC(y, m - 1 + n, 1));
  return x.toISOString().slice(0, 7);
}

/** Every day from `from` to `to`, both included. */
export function hariAntara(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/** 0 = Senin … 6 = Minggu */
export function urutanHari(d: string) {
  return (parse(d).getUTCDay() + 6) % 7;
}
