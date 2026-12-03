import "server-only";
import { all, cari, getSettings, type Foto, type Kegiatan, type User } from "./db";
import { addDays, weekDays } from "./week";
import { HttpError } from "./auth";

export type KegiatanLengkap = Kegiatan & { fotos: Foto[] };

export async function kegiatanMinggu(userId: string, monday: string): Promise<KegiatanLengkap[]> {
  const end = addDays(monday, 6);
  const kegiatan = await cari("kegiatan", { user_id: userId, tanggal: { dari: monday, sampai: end } });
  const fotos = await cari("foto", { kegiatan_id: kegiatan.map((k) => k.id) });
  return kegiatan
    .sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai))
    .map((k) => ({
      ...k,
      fotos: fotos
        .filter((f) => f.kegiatan_id === k.id)
        .sort((a, b) => Number(a.urutan) - Number(b.urutan)),
    }));
}

/** Days to show for a week: working days, plus Sunday/Saturday if they hold entries. */
export async function hariMinggu(monday: string, items: Kegiatan[]): Promise<string[]> {
  const s = await getSettings();
  const n = s.hari_kerja === "5" ? 5 : 6;
  const days = weekDays(monday, 7);
  return days.filter((d, i) => i < n || items.some((k) => k.tanggal === d));
}

export async function daftarMagang(): Promise<User[]> {
  return (await all("users"))
    .filter((u) => u.peran === "magang" && u.status === "aktif")
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

export async function daftarPembimbing(): Promise<User[]> {
  return (await all("users"))
    .filter((u) => (u.peran === "pembimbing" || u.peran === "admin") && u.status === "aktif")
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

/**
 * Rooms to suggest in the activity form: the person's own recent rooms first
 * (newest first), then rooms other interns use often. Case-insensitive, no repeats.
 */
export async function saranRuangan(userId: string, max = 8): Promise<string[]> {
  const rows = (await all("kegiatan")).filter((k) => k.ruangan?.trim());
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (r: string) => {
    const key = r.trim().toLowerCase();
    if (!seen.has(key) && out.length < max) {
      seen.add(key);
      out.push(r.trim());
    }
  };
  rows
    .filter((k) => k.user_id === userId)
    .sort((a, b) => (b.tanggal + b.diubah_pada).localeCompare(a.tanggal + a.diubah_pada))
    .forEach((k) => add(k.ruangan));
  const hitung = new Map<string, { nama: string; n: number }>();
  for (const k of rows) {
    const key = k.ruangan.trim().toLowerCase();
    const h = hitung.get(key) ?? { nama: k.ruangan.trim(), n: 0 };
    h.n++;
    hitung.set(key, h);
  }
  [...hitung.values()].sort((a, b) => b.n - a.n).forEach((h) => add(h.nama));
  return out;
}

/** Returns the id if it belongs to an active mentor or admin, otherwise throws 400. */
export async function cekPembimbing(id: string): Promise<string> {
  const ok = (await daftarPembimbing()).some((p) => p.id === id);
  if (!ok) throw new HttpError(400, "Pembimbing tidak ditemukan atau belum aktif");
  return id;
}
