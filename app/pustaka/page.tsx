import type { Metadata } from "next";
import { Suspense } from "react";
import { bolehDiindeks, daftarPublik } from "@/lib/publik";
import { cuplikan, pecahKueri, skor } from "@/lib/cari";
import { KaryaKartu } from "@/components/KaryaKartu";
import { PustakaFilter } from "@/components/PustakaFilter";

export async function generateMetadata(): Promise<Metadata> {
  const index = await bolehDiindeks();
  return {
    title: "Perpustakaan karya anak magang",
    description: "Tulisan, gambar, dan video karya anak magang, untuk bahan belajar.",
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
  };
}

type SP = { q?: string; jenis?: string; kategori?: string; angkatan?: string; urut?: string };

export default async function PustakaPublik({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const semua = await daftarPublik();
  const kueri = pecahKueri(String(sp.q ?? "").trim());
  const adaKueri = kueri.cari.length + kueri.kecuali.length > 0;
  const urut = sp.urut === "baru" || sp.urut === "lama" || sp.urut === "judul" ? sp.urut : adaKueri ? "cocok" : "baru";
  const list = semua
    .filter((k) => (!sp.jenis || k.jenis === sp.jenis) && (!sp.kategori || k.kategori === sp.kategori) && (!sp.angkatan || k.angkatan === sp.angkatan))
    .map((k) => ({
      ...k,
      skor: adaKueri
        ? skor([{ teks: k.judul, bobot: 6 }, { teks: `${k.kategori} ${k.jenis}`, bobot: 3 }, { teks: k.ringkasan, bobot: 2 }, { teks: k.isi, bobot: 1 }], kueri)
        : 1,
    }))
    .filter((k) => k.skor > 0)
    .sort((a, b) =>
      urut === "cocok" ? b.skor - a.skor || b.terbit.localeCompare(a.terbit)
        : urut === "lama" ? a.terbit.localeCompare(b.terbit)
          : urut === "judul" ? a.judul.localeCompare(b.judul, "id")
            : b.terbit.localeCompare(a.terbit),
    );
  const angkatan = [...new Set(semua.map((k) => k.angkatan).filter(Boolean))].sort().reverse();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-teal lg:text-4xl">Perpustakaan karya anak magang</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted lg:text-base">Tulisan, desain, foto, dan video tutorial buatan anak magang, dibagikan supaya bisa jadi bahan belajar.</p>
      </div>
      <Suspense>
        <PustakaFilter angkatan={angkatan} adaKueri={adaKueri} placeholder="Cari judul, isi, atau kategori" />
      </Suspense>
      {adaKueri && <p className="text-sm text-muted" role="status"><span className="font-bold text-teal">{list.length}</span> karya ditemukan</p>}
      {list.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((k) => (
            <li key={k.id} className="animate-dissolve">
              <KaryaKartu
                k={k}
                href={`/pustaka/${k.id}`}
                cuplikan={kueri.cari.length ? cuplikan(k.ringkasan, kueri.cari, 140) ?? cuplikan(k.isi, kueri.cari, 140) : null}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="card px-6 py-12 text-center text-sm text-muted">{semua.length ? "Tidak ada karya yang cocok." : "Belum ada karya yang ditampilkan di sini."}</p>
      )}
    </div>
  );
}
