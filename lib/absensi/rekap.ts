// Day status and totals for attendance recaps. Pure, so pages and print views share it.
import { PULANG_SAMPAI_MENIT } from "./jadwal";

export type BarisAbsen = {
  tanggal: string;
  shift: string;
  jadwal_masuk: string | null;
  jadwal_pulang: string | null;
  masuk_pada: string | null;
  pulang_pada: string | null;
  masuk_offline?: boolean;
  pulang_offline?: boolean;
  terlambat_menit: number;
  pulang_cepat_menit: number;
  status: "hadir" | "izin" | "sakit";
  keterangan: string;
  dikoreksi: boolean;
};

export type StatusHari = "hadir" | "terlambat" | "izin" | "sakit" | "alpa" | "belum" | "berlangsung" | "tanpa_pulang" | "libur" | "nanti";

export const LABEL_STATUS: Record<StatusHari, string> = {
  hadir: "Hadir",
  terlambat: "Terlambat",
  izin: "Izin",
  sakit: "Sakit",
  alpa: "Alpa",
  belum: "Belum absen",
  berlangsung: "Sedang bertugas",
  tanpa_pulang: "Tidak absen pulang",
  libur: "Libur",
  nanti: "",
};

/** Tailwind classes for a status chip. */
export const WARNA_STATUS: Record<StatusHari, string> = {
  hadir: "bg-mint text-teal-700",
  terlambat: "bg-blush text-salmon-700",
  izin: "bg-teal-50 text-teal",
  sakit: "bg-teal-50 text-teal",
  alpa: "bg-salmon text-ink",
  belum: "bg-cream text-muted",
  berlangsung: "bg-mint-50 text-teal",
  tanpa_pulang: "bg-blush text-salmon-700",
  libur: "bg-transparent text-muted",
  nanti: "bg-transparent text-muted",
};

export function statusHari(
  row: BarisAbsen | undefined,
  tanggal: string,
  o: { hariIni: string; sekarang: Date; kerja: boolean },
): StatusHari {
  if (row) {
    if (row.status === "izin" || row.status === "sakit") return row.status;
    if (!row.masuk_pada) return "belum";
    if (!row.pulang_pada) {
      const batas = row.jadwal_pulang ? new Date(row.jadwal_pulang).getTime() + PULANG_SAMPAI_MENIT * 60_000 : 0;
      return o.sekarang.getTime() < batas ? "berlangsung" : "tanpa_pulang";
    }
    return row.terlambat_menit > 0 ? "terlambat" : "hadir";
  }
  if (!o.kerja) return "libur";
  if (tanggal > o.hariIni) return "nanti";
  if (tanggal === o.hariIni) return "belum";
  return "alpa";
}

export type Jumlah = { hadir: number; terlambat: number; menitTerlambat: number; izin: number; sakit: number; alpa: number; tanpaPulang: number; pulangCepat: number };

export function hitung(rows: { status: StatusHari; row?: BarisAbsen }[]): Jumlah {
  const j: Jumlah = { hadir: 0, terlambat: 0, menitTerlambat: 0, izin: 0, sakit: 0, alpa: 0, tanpaPulang: 0, pulangCepat: 0 };
  for (const { status, row } of rows) {
    if (status === "hadir" || status === "terlambat" || status === "berlangsung" || status === "tanpa_pulang") j.hadir++;
    if (row && row.status === "hadir" && row.terlambat_menit > 0) {
      j.terlambat++;
      j.menitTerlambat += row.terlambat_menit;
    }
    if (row && row.pulang_cepat_menit > 0) j.pulangCepat++;
    if (status === "izin") j.izin++;
    if (status === "sakit") j.sakit++;
    if (status === "alpa") j.alpa++;
    if (status === "tanpa_pulang") j.tanpaPulang++;
  }
  return j;
}

export function menitTeks(m: number): string {
  if (m < 60) return `${m} menit`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} jam ${m % 60} menit` : `${h} jam`;
}

/** Compact form for narrow tables: "12m", "3j 41m". */
export function menitPendek(m: number): string {
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}j ${m % 60}m` : `${h}j`;
}
