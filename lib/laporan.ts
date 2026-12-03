import "server-only";
import { all, cari, getSettings, type User } from "./db";
import type { KegiatanLengkap } from "./data";
import { addDays, batasBulan, hariAntara, mondayOf, namaBulan, tanggalPanjang, tanggalPendek, urutanHari } from "./week";

/** A report period: one week (Monday to Sunday) or one calendar month. */
export type Periode = {
  jenis: "minggu" | "bulan";
  mulai: string;
  selesai: string;
  /** Heading on the printed sheet. */
  judul: string;
  /** Human date range, e.g. "1 Nov – 30 November 2026". */
  label: string;
  /** Short, file-name friendly key: "2026-11-30" or "2026-11". */
  kunci: string;
};

export function periodeMinggu(tanggal: string): Periode {
  const mulai = mondayOf(tanggal);
  return { jenis: "minggu", mulai, selesai: addDays(mulai, 6), judul: "Laporan Kegiatan Mingguan", label: "", kunci: mulai };
}

export function periodeBulan(bulan: string): Periode {
  const [mulai, selesai] = batasBulan(bulan);
  return { jenis: "bulan", mulai, selesai, judul: "Laporan Kegiatan Bulanan", label: namaBulan(bulan), kunci: bulan };
}

/**
 * Activities with photos for several interns at once, with one read of each table
 * (a cohort export does not cost one Sheets call per intern).
 */
export async function kegiatanPeriode(userIds: string[], p: Periode): Promise<Map<string, KegiatanLengkap[]>> {
  const ids = new Set(userIds);
  const kegiatan = await cari("kegiatan", { user_id: userIds, tanggal: { dari: p.mulai, sampai: p.selesai } });
  const fotos = await cari("foto", { kegiatan_id: kegiatan.map((k) => k.id) });
  const fotoPer = new Map<string, typeof fotos>();
  for (const f of fotos) {
    if (!ids.has(f.user_id)) continue;
    const l = fotoPer.get(f.kegiatan_id) ?? [];
    l.push(f);
    fotoPer.set(f.kegiatan_id, l);
  }
  const out = new Map<string, KegiatanLengkap[]>(userIds.map((id) => [id, []]));
  kegiatan
    .filter((k) => ids.has(k.user_id) && k.tanggal >= p.mulai && k.tanggal <= p.selesai)
    .sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai))
    .forEach((k) =>
      out.get(k.user_id)!.push({
        ...k,
        fotos: (fotoPer.get(k.id) ?? []).sort((a, b) => Number(a.urutan) - Number(b.urutan)),
      }),
    );
  return out;
}

/**
 * Days to list in a period: working days (per Admin settings), plus any weekend day
 * that holds entries. For a month, days outside the internship are left out too,
 * unless they hold entries.
 */
export function hariPeriode(p: Periode, items: { tanggal: string }[], hariKerja: number, owner?: User): string[] {
  const ada = new Set(items.map((k) => k.tanggal));
  return hariAntara(p.mulai, p.selesai).filter((d) => {
    if (ada.has(d)) return true;
    if (urutanHari(d) >= hariKerja) return false;
    if (p.jenis === "bulan" && owner) {
      if (owner.tgl_mulai && d < owner.tgl_mulai) return false;
      if (owner.tgl_selesai && d > owner.tgl_selesai) return false;
    }
    return true;
  });
}

export async function jumlahHariKerja() {
  return (await getSettings()).hari_kerja === "5" ? 5 : 6;
}

/** Label of the period as shown on the sheet. */
export function labelPeriode(p: Periode, days: string[]) {
  if (p.jenis === "bulan") return `${p.label} (${tanggalPanjang(p.mulai)} – ${tanggalPanjang(p.selesai)})`;
  const akhir = days.at(-1) ?? p.mulai;
  return `${tanggalPendek(p.mulai)} – ${tanggalPanjang(akhir)}`;
}

/** "Laporan-Mingguan_Budi-Santoso_2026-11-30": used as the PDF's default file name. */
export function namaBerkas(p: Periode, nama: string) {
  const bersih = nama.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "laporan";
  return `Laporan-${p.jenis === "bulan" ? "Bulanan" : "Mingguan"}_${bersih}_${p.kunci}`;
}

/** Interns of a cohort: the year their internship started. Past interns count too. */
export function angkatanOf(u: User) {
  return (u.tgl_mulai || u.didaftar_pada || "").slice(0, 4);
}
