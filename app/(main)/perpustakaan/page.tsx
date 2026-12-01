import Link from "next/link";
import { Suspense } from "react";
import { requireActive, isStaff } from "@/lib/auth";
import { daftarKarya } from "@/lib/karya";
import { KaryaKartu } from "@/components/KaryaKartu";
import { PustakaFilter } from "@/components/PustakaFilter";
import { cuplikan, pecahKueri, skor } from "@/lib/cari";
import { getSettings } from "@/lib/db";

export const metadata = { title: "Perpustakaan" };

type SP = { lihat?: string; q?: string; jenis?: string; kategori?: string; angkatan?: string; urut?: string };

export default async function Perpustakaan({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireActive();
  const sp = await searchParams;
  const staff = isStaff(me);
  const [semua, settings] = await Promise.all([daftarKarya(), getSettings()]);
  const terbit = semua.filter((k) => k.status === "terbit");
  const milikku = semua.filter((k) => k.user_id === me.id);
  const antre = staff ? semua.filter((k) => k.status === "menunggu") : [];
  const lihat = sp.lihat === "saya" ? "saya" : sp.lihat === "tinjau" && staff ? "tinjau" : "semua";
  const sumber = lihat === "saya" ? milikku : lihat === "tinjau" ? antre : terbit;

  const qs = String(sp.q ?? "").trim().slice(0, 200);
  const kueri = pecahKueri(qs);
  const adaKueri = kueri.cari.length + kueri.kecuali.length > 0;
  const urut = sp.urut === "baru" || sp.urut === "lama" || sp.urut === "judul" ? sp.urut : adaKueri ? "cocok" : "baru";
  const waktu = (k: (typeof semua)[number]) => k.ditinjau_pada || k.dibuat_pada;
  const list = sumber
    .filter(
      (k) =>
        (!sp.jenis || k.jenis === sp.jenis) &&
        (!sp.kategori || k.kategori === sp.kategori) &&
        (!sp.angkatan || k.angkatan === sp.angkatan),
    )
    .map((k) => ({
      ...k,
      skor: adaKueri
        ? skor(
            [
              { teks: k.judul, bobot: 6 },
              { teks: `${k.kategori} ${k.jenis}`, bobot: 3 },
              { teks: k.penulis, bobot: 3 },
              { teks: k.ringkasan, bobot: 2 },
              { teks: k.isi, bobot: 1 },
            ],
            kueri,
          )
        : 1,
    }))
    .filter((k) => k.skor > 0)
    .sort((a, b) =>
      urut === "cocok"
        ? b.skor - a.skor || waktu(b).localeCompare(waktu(a))
        : urut === "lama"
          ? waktu(a).localeCompare(waktu(b))
          : urut === "judul"
            ? a.judul.localeCompare(b.judul, "id")
            : waktu(b).localeCompare(waktu(a)),
    )
    .map((k) => ({
      ...k,
      // With a search, show where the words were found instead of the summary.
      cuplikan: kueri.cari.length ? cuplikan(k.ringkasan, kueri.cari, 140) ?? cuplikan(k.isi, kueri.cari, 140) : null,
    }));
  const angkatan = [...new Set(terbit.map((k) => k.angkatan).filter(Boolean))].sort().reverse();
  const tersaring = !!(adaKueri || sp.jenis || sp.kategori || sp.angkatan);
  const publik = settings.pustaka_publik === "1";

  const tabs = [
    { id: "semua", label: "Semua", n: terbit.length },
    { id: "saya", label: "Karyaku", n: milikku.length },
    ...(staff ? [{ id: "tinjau", label: "Tinjau", n: antre.length }] : []),
  ];

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="lg:flex lg:items-end lg:justify-between lg:gap-6">
        <div>
          <h1 className="text-2xl font-extrabold text-teal lg:text-3xl">Perpustakaan</h1>
          <p className="mt-1 text-sm text-muted">Karya anak magang dari angkatan ke angkatan, untuk bahan belajar generasi berikutnya.</p>
        </div>
        <Link href="/perpustakaan/baru" className="btn-accent mt-4 w-full shadow-lg shadow-salmon/30 lg:mt-0 lg:w-auto lg:shrink-0">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg> Bagikan karya
        </Link>
      </div>

      <nav aria-label="Tampilan" className={`grid gap-1 rounded-full bg-teal-50 p-1 text-sm font-semibold lg:inline-grid lg:w-auto ${staff ? "grid-cols-3" : "grid-cols-2"}`}>
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.id === "semua" ? "/perpustakaan" : `/perpustakaan?lihat=${t.id}`}
            aria-current={lihat === t.id ? "page" : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-full px-2 py-2 text-center text-xs sm:text-sm lg:px-5 ${lihat === t.id ? "bg-teal text-white" : "text-teal"}`}
          >
            <span className="truncate">{t.label}</span>
            {t.n > 0 && (
              <span className={`rounded-full px-1.5 text-[11px] leading-5 ${t.id === "tinjau" ? "bg-salmon text-ink" : lihat === t.id ? "bg-white/20" : "bg-white"}`}>{t.n}</span>
            )}
          </Link>
        ))}
      </nav>

      {publik && staff && (
        <p className="rounded-2xl bg-mint-50 px-4 py-3 text-sm text-teal">
          Halaman publik sedang aktif: <Link href="/pustaka" target="_blank" className="font-semibold underline underline-offset-2">lihat /pustaka</Link>. Admin bisa mematikannya di Admin → Pengaturan.
        </p>
      )}

      <Suspense>
        <PustakaFilter angkatan={angkatan} adaKueri={adaKueri} />
      </Suspense>

      {tersaring && (
        <p className="text-sm text-muted" role="status">
          <span className="font-bold text-teal">{list.length}</span> karya ditemukan
          {qs && <> untuk <span className="font-semibold text-ink">&ldquo;{qs}&rdquo;</span></>}
        </p>
      )}

      {list.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((k) => (
            <li key={k.id} className="animate-dissolve">
              <KaryaKartu k={k} cuplikan={k.cuplikan} publik={publik && k.tampil_publik === "ya" && k.status === "terbit"} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card grid justify-items-center gap-2 px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-mint text-teal">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M9 7h6" /></svg>
          </span>
          <p className="font-bold text-teal">
            {tersaring ? "Tidak ada karya yang cocok" : lihat === "tinjau" ? "Semua karya sudah ditinjau" : lihat === "saya" ? "Kamu belum membagikan karya" : "Perpustakaan masih kosong"}
          </p>
          <p className="max-w-sm text-sm text-muted">
            {tersaring
              ? "Coba kata kunci lain atau hapus saringan."
              : lihat === "tinjau"
                ? "Karya baru dari anak magang akan muncul di sini."
                : "Tulisan, desain, foto, atau video tutorial buatanmu bisa jadi bahan belajar adik-adik magang berikutnya."}
          </p>
        </div>
      )}
    </div>
  );
}
