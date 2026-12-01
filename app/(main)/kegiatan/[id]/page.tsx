import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { all, find } from "@/lib/db";
import { mondayOf } from "@/lib/week";
import { KegiatanForm } from "@/components/KegiatanForm";
import { saranRuangan } from "@/lib/data";

export const metadata = { title: "Ubah kegiatan" };

export default async function Ubah({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireActive();
  const { id } = await params;
  const k = await find("kegiatan", (r) => r.id === id);
  if (!k || (k.user_id !== user.id && user.peran !== "admin")) notFound();
  const fotos = (await all("foto"))
    .filter((f) => f.kegiatan_id === id)
    .sort((a, b) => Number(a.urutan) - Number(b.urutan))
    .map((f) => ({ id: f.id, keterangan: f.keterangan }));
  return (
    <div className="lg:max-w-5xl">
      <div className="mb-4 flex items-center gap-3 lg:mb-6">
        <Link href={`/beranda?minggu=${mondayOf(k.tanggal)}`} className="grid size-9 place-items-center rounded-full bg-white text-teal shadow">‹</Link>
        <h1 className="text-xl font-extrabold text-teal lg:text-3xl">Ubah kegiatan</h1>
      </div>
      <KegiatanForm pemilik={user.id} monday={mondayOf(k.tanggal)} saran={await saranRuangan(k.user_id)} awal={{ ...k, ruangan: k.ruangan ?? "", fotos }} />
    </div>
  );
}
