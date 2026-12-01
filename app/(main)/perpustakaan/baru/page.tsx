import Link from "next/link";
import { isStaff, requireActive } from "@/lib/auth";
import { angkatanAwal } from "@/lib/karya";
import { KaryaForm } from "@/components/KaryaForm";

export const metadata = { title: "Bagikan karya" };

export default async function BagikanKarya() {
  const me = await requireActive();
  return (
    <div className="lg:max-w-5xl">
      <div className="mb-4 flex items-center gap-3 lg:mb-6">
        <Link href="/perpustakaan" aria-label="Kembali ke Perpustakaan" className="grid size-9 place-items-center rounded-full bg-white text-teal shadow">‹</Link>
        <h1 className="text-xl font-extrabold text-teal lg:text-3xl">Bagikan karya</h1>
      </div>
      <KaryaForm
        staff={isStaff(me)}
        awal={{ jenis: "tulisan", judul: "", kategori: "", angkatan: angkatanAwal(me), ringkasan: "", isi: "", youtube: "", gambar: [] }}
      />
    </div>
  );
}
