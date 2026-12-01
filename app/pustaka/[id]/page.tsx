import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bolehDiindeks, karyaPublik } from "@/lib/publik";
import { isYoutubeId, youtubeEmbed, youtubeWatch } from "@/lib/pustaka";
import { TeksKarya } from "@/components/TeksKarya";
import { JenisIcon } from "@/components/KaryaKartu";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const data = await karyaPublik((await params).id);
  const index = await bolehDiindeks();
  return {
    title: data?.k.judul ?? "Perpustakaan",
    description: data?.k.ringkasan || undefined,
    robots: index && data ? { index: true, follow: true } : { index: false, follow: false },
  };
}

const bulanTahun = (iso: string) => (iso ? new Date(iso).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "");

export default async function KaryaPublikDetail({ params }: P) {
  const data = await karyaPublik((await params).id);
  if (!data) notFound();
  const { k, gambar } = data;
  const video = isYoutubeId(k.youtube_id) ? k.youtube_id : "";

  return (
    <article className="mx-auto max-w-3xl space-y-5">
      <Link href="/pustaka" className="inline-flex items-center gap-2 text-sm font-semibold text-teal">
        <span className="grid size-9 place-items-center rounded-full bg-white shadow">‹</span> Semua karya
      </Link>
      <header>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip gap-1 bg-white text-teal"><JenisIcon jenis={k.jenis} size={13} /> {k.jenis[0]?.toUpperCase() + k.jenis.slice(1)}</span>
          {k.kategori && <span className="chip bg-white text-teal">{k.kategori}</span>}
          {k.angkatan && <span className="chip bg-white text-teal">Angkatan {k.angkatan}</span>}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold leading-tight text-teal lg:text-4xl">{k.judul}</h1>
        {k.ringkasan && <p className="mt-2 text-base text-muted lg:text-lg">{k.ringkasan}</p>}
        <p className="mt-2 text-xs text-muted">Karya anak magang{k.terbit ? ` · ${bulanTahun(k.terbit)}` : ""}</p>
      </header>

      {video && (
        <div className="overflow-hidden rounded-2xl bg-ink shadow-lg">
          <iframe
            src={youtubeEmbed(video)}
            title={k.judul}
            className="aspect-video w-full"
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
      {gambar.length > 0 && (
        <div className={`grid gap-2 ${gambar.length > 1 ? "grid-cols-2" : ""}`}>
          {gambar.map((id, i) => (
            <div key={id} className={`overflow-hidden rounded-2xl bg-teal-50 ${i === 0 && gambar.length !== 2 ? "col-span-2" : "aspect-square"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/pustaka/gambar/${id}`} alt={`Gambar ${i + 1} dari ${k.judul}`} loading={i ? "lazy" : "eager"} className={`size-full ${i === 0 && gambar.length !== 2 ? "max-h-[70vh] object-contain" : "object-cover"}`} />
            </div>
          ))}
        </div>
      )}
      {k.isi && (
        <section className="card p-5 lg:p-7">
          <TeksKarya isi={k.isi} />
        </section>
      )}
      {video && (
        <a href={youtubeWatch(video)} target="_blank" rel="noopener noreferrer" className="inline-flex text-sm font-semibold text-salmon-700 underline underline-offset-2">
          Buka video di YouTube
        </a>
      )}
    </article>
  );
}
