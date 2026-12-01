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
