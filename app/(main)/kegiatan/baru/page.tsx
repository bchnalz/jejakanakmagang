import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { isDate, mondayOf, today } from "@/lib/week";
import { KegiatanForm } from "@/components/KegiatanForm";
import { saranRuangan } from "@/lib/data";

export const metadata = { title: "Kegiatan baru" };

export default async function Baru({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const user = await requireActive(["magang", "admin"]);
  const { tanggal } = await searchParams;
  const t = isDate(tanggal) ? tanggal : today();
  return (
    <div className="lg:max-w-5xl">
      <div className="mb-4 flex items-center gap-3 lg:mb-6">
        <Link href={`/beranda?minggu=${mondayOf(t)}`} className="grid size-9 place-items-center rounded-full bg-white text-teal shadow">‹</Link>
        <h1 className="text-xl font-extrabold text-teal lg:text-3xl">Kegiatan baru</h1>
      </div>
      <KegiatanForm pemilik={user.id} monday={mondayOf(t)} saran={await saranRuangan(user.id)} awal={{ tanggal: t, jam_mulai: "", jam_selesai: "", ruangan: "", kategori: "", uraian: "", fotos: [] }} />
    </div>
  );
}
