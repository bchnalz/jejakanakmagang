import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaff, requireActive } from "@/lib/auth";
import { all, find, getSettings } from "@/lib/db";
import { bolehUbah, urutGambar } from "@/lib/karya";
import { youtubeWatch, type Jenis } from "@/lib/pustaka";
import { KaryaForm } from "@/components/KaryaForm";

export const metadata = { title: "Ubah karya" };

export default async function UbahKarya({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireActive();
  const { id } = await params;
  const k = await find("karya", (r) => r.id === id);
  if (!k || !bolehUbah(me, k)) notFound();
  const publik = (await getSettings()).pustaka_publik === "1";
  const gambar = urutGambar((await all("karya_gambar")).filter((g) => g.karya_id === id)).map((g) => ({ id: g.id }));
  return (
    <div className="lg:max-w-5xl">
      <div className="mb-4 flex items-center gap-3 lg:mb-6">
        <Link href={`/perpustakaan/${id}`} aria-label="Kembali ke karya" className="grid size-9 place-items-center rounded-full bg-white text-teal shadow">‹</Link>
        <h1 className="text-xl font-extrabold text-teal lg:text-3xl">Ubah karya</h1>
      </div>
      <KaryaForm
        staff={isStaff(me)}
        publik={publik}
        awal={{
          id: k.id,
          jenis: k.jenis as Jenis,
          judul: k.judul,
          kategori: k.kategori,
          angkatan: k.angkatan,
          ringkasan: k.ringkasan,
          isi: k.isi,
          youtube: k.youtube_id ? youtubeWatch(k.youtube_id) : "",
          gambar,
          status: k.status,
          izin_publik: k.izin_publik === "ya",
        }}
      />
    </div>
  );
}
