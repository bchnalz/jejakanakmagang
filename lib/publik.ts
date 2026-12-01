import "server-only";
import { all, getSettings, type Karya } from "./db";
import { urutGambar } from "./karya";

/**
 * Public Perpustakaan page (/pustaka). Off by default. A work shows there only when
 * all of these hold, checked on the server for every page and every image:
 *  - an admin switched the page on in Admin → Pengaturan,
 *  - the work is published (reviewed),
 *  - its author ticked the public-page consent,
 *  - an admin chose this work for the public page.
 * Nothing that identifies a person is shown: no author name, school, photo or e-mail.
 */
export async function publikAktif() {
  return (await getSettings()).pustaka_publik === "1";
}

export async function bolehDiindeks() {
  return (await getSettings()).pustaka_publik_index === "1";
}

export const tampilPublik = (k: Karya) => k.status === "terbit" && k.izin_publik === "ya" && k.tampil_publik === "ya";

/** Only the fields the public page needs. */
export type KaryaPublik = {
  id: string; judul: string; jenis: string; kategori: string; angkatan: string; ringkasan: string;
  isi: string; youtube_id: string; status: string; penulis: string; sampul: string; terbit: string;
};

function bersihkan(k: Karya, sampul: string): KaryaPublik {
  return {
    id: k.id, judul: k.judul, jenis: k.jenis, kategori: k.kategori, angkatan: k.angkatan, ringkasan: k.ringkasan,
    isi: k.isi, youtube_id: k.youtube_id, status: k.status, penulis: "", sampul, terbit: k.publik_pada || k.ditinjau_pada,
  };
}

export async function daftarPublik(): Promise<KaryaPublik[]> {
  const [karya, gambar] = await Promise.all([all("karya"), all("karya_gambar")]);
  const sampul = new Map<string, string>();
  for (const g of urutGambar(gambar)) if (!sampul.has(g.karya_id)) sampul.set(g.karya_id, g.id);
  return karya
    .filter(tampilPublik)
    .map((k) => bersihkan(k, sampul.get(k.id) ?? ""))
    .sort((a, b) => b.terbit.localeCompare(a.terbit));
}

export async function karyaPublik(id: string): Promise<{ k: KaryaPublik; gambar: string[] } | null> {
  const [karya, gambar] = await Promise.all([all("karya"), all("karya_gambar")]);
  const k = karya.find((r) => r.id === id);
  if (!k || !tampilPublik(k)) return null;
  const foto = urutGambar(gambar.filter((g) => g.karya_id === id)).map((g) => g.id);
  return { k: bersihkan(k, foto[0] ?? ""), gambar: foto };
}
