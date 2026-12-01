import "server-only";
import { all, find, type Karya, type KaryaGambar, type User } from "./db";
import { HttpError, isStaff } from "./auth";
import { pushToUsers } from "./push";

/** Published works are open to every active member; drafts only to the author and mentors/admins. */
export function bolehLihat(viewer: User, k: Karya) {
  return k.status === "terbit" || k.user_id === viewer.id || isStaff(viewer);
}

/** Only the author (or an admin) changes or deletes a work. */
export function bolehUbah(viewer: User, k: Karya) {
  return k.user_id === viewer.id || viewer.peran === "admin";
}

export async function ambilKarya(id: string, fresh = false): Promise<Karya> {
  const k = fresh ? (await all("karya", true)).find((r) => r.id === id) : await find("karya", (r) => r.id === id);
  if (!k) throw new HttpError(404, "Karya tidak ditemukan");
  return k;
}

export function urutGambar(list: KaryaGambar[]) {
  return [...list].sort((a, b) => Number(a.urutan) - Number(b.urutan) || a.dibuat_pada.localeCompare(b.dibuat_pada));
}

export type KaryaKartu = Karya & { penulis: string; penulis_foto: string; sampul: string };

/** Works with their author's name and first image, newest first. */
export async function daftarKarya(): Promise<KaryaKartu[]> {
  const [karya, gambar, users] = await Promise.all([all("karya"), all("karya_gambar"), all("users")]);
  const orang = new Map(users.map((u) => [u.id, u]));
  const sampul = new Map<string, KaryaGambar>();
  for (const g of urutGambar(gambar)) if (!sampul.has(g.karya_id)) sampul.set(g.karya_id, g);
  return karya
    .map((k) => ({
      ...k,
      penulis: orang.get(k.user_id)?.nama ?? "Anak magang",
      penulis_foto: orang.get(k.user_id)?.foto_url ?? "",
      sampul: sampul.get(k.id)?.id ?? "",
    }))
    .sort((a, b) => (b.ditinjau_pada || b.dibuat_pada).localeCompare(a.ditinjau_pada || a.dibuat_pada));
}

/** Default cohort for a new work: the year the intern started, else this year. */
export function angkatanAwal(u: User) {
  return (u.tgl_mulai || new Date().toISOString()).slice(0, 4);
}

/** Push to every active mentor and admin that a work is waiting for review. */
export async function kabariPeninjau(id: string, nama: string, judul: string) {
  const staff = (await all("users")).filter((u) => isStaff(u) && u.status === "aktif").map((u) => u.id);
  await pushToUsers({ title: "Karya baru menunggu ditinjau", body: `${nama}: ${judul}`.slice(0, 140), url: `/perpustakaan/${id}`, tag: `karya-${id}` }, staff);
}
