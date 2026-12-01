import "server-only";
import { all, getSettings, type Foto, type Kegiatan, type User } from "./db";
import { addDays, weekDays } from "./week";

export type KegiatanLengkap = Kegiatan & { fotos: Foto[] };

export async function kegiatanMinggu(userId: string, monday: string): Promise<KegiatanLengkap[]> {
  const end = addDays(monday, 6);
  const [kegiatan, fotos] = await Promise.all([all("kegiatan"), all("foto")]);
  return kegiatan
    .filter((k) => k.user_id === userId && k.tanggal >= monday && k.tanggal <= end)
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
