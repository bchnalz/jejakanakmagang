import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaff, requireActive } from "@/lib/auth";
import { all, find, getSettings } from "@/lib/db";
import { bolehLihat, bolehUbah, urutGambar } from "@/lib/karya";
import { isYoutubeId, STATUS_LABEL, youtubeEmbed, youtubeWatch } from "@/lib/pustaka";
import { TeksKarya } from "@/components/TeksKarya";
import { AksiKarya, PublikKarya } from "@/components/TinjauKarya";
import { JenisIcon } from "@/components/KaryaKartu";

export const metadata = { title: "Perpustakaan" };

const tgl = (iso: string) => (iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "");

export default async function DetailKarya({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireActive();
  const { id } = await params;
  const k = await find("karya", (r) => r.id === id);
  if (!k || !bolehLihat(me, k)) notFound();
  const [gambar, users, settings] = await Promise.all([all("karya_gambar"), all("users"), getSettings()]);
  const publikAktif = settings.pustaka_publik === "1";
  const foto = urutGambar(gambar.filter((g) => g.karya_id === id));
  const penulis = users.find((u) => u.id === k.user_id);
  const peninjau = k.ditinjau_oleh ? users.find((u) => u.id === k.ditinjau_oleh) : undefined;
  const milikku = k.user_id === me.id;
  const video = isYoutubeId(k.youtube_id) ? k.youtube_id : "";

  const Media = () => (
    <>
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
      {foto.length > 0 && (
        <div className={`grid gap-2 ${foto.length > 1 ? "grid-cols-2" : ""}`}>
          {foto.map((g, i) => (
            <a
              key={g.id}
              href={`/api/karya-gambar/${g.id}`}
              target="_blank"
              rel="noopener"
              className={`animate-dissolve block overflow-hidden rounded-2xl bg-teal-50 ${i === 0 && foto.length !== 2 ? "col-span-2" : "aspect-square"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/karya-gambar/${g.id}`} alt={`Gambar ${i + 1} dari ${k.judul}`} loading={i ? "lazy" : "eager"} className={`size-full ${i === 0 && foto.length !== 2 ? "max-h-[70vh] object-contain" : "object-cover"}`} />
            </a>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="lg:max-w-6xl">
      <div className="mb-4 flex items-center gap-3 lg:mb-6">
        <Link href="/perpustakaan" aria-label="Kembali ke Perpustakaan" className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-teal shadow">‹</Link>
        <span className="text-sm font-semibold text-muted">Perpustakaan</span>
      </div>

      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8 lg:space-y-0">
        <article className="space-y-5">
          {k.status !== "terbit" && (
            <div className={`rounded-2xl px-4 py-3 text-sm ${k.status === "ditolak" ? "bg-blush text-teal-700" : "bg-mint text-teal"}`}>
              <p className="font-bold">{STATUS_LABEL[k.status] ?? k.status}</p>
              <p className="mt-0.5">
                {k.status === "ditolak"
                  ? k.catatan_tinjau || "Pembimbing meminta karya ini diperbaiki."
                  : milikku
                    ? "Karyamu baru bisa dilihat semua orang setelah disetujui pembimbing atau admin."
                    : "Belum terlihat oleh anak magang lain sampai diterbitkan."}
              </p>
              {k.status === "ditolak" && milikku && <p className="mt-1 text-xs">Ubah karyanya, lalu kirim lagi untuk ditinjau.</p>}
            </div>
          )}

          <header>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip gap-1 bg-mint text-teal"><JenisIcon jenis={k.jenis} size={13} /> {k.jenis[0]?.toUpperCase() + k.jenis.slice(1)}</span>
              {k.kategori && <span className="chip bg-teal-50 text-teal">{k.kategori}</span>}
              {k.angkatan && <span className="chip bg-teal-50 text-teal">Angkatan {k.angkatan}</span>}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold leading-tight text-teal lg:text-4xl">{k.judul}</h1>
            {k.ringkasan && <p className="mt-2 text-base text-muted lg:text-lg">{k.ringkasan}</p>}
          </header>

          <Media />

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

        <aside className="space-y-4 lg:sticky lg:top-10">
          <section className="card flex items-center gap-3 p-4">
            {penulis?.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={penulis.foto_url} alt="" className="size-11 shrink-0 rounded-full ring-2 ring-mint" referrerPolicy="no-referrer" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint font-bold text-teal">{penulis?.nama[0] ?? "?"}</span>
            )}
            <div className="min-w-0 text-sm">
              <p className="truncate font-bold text-ink">{penulis?.nama ?? "Anak magang"}</p>
              <p className="truncate text-xs text-muted">{[penulis?.sekolah, penulis?.jurusan].filter(Boolean).join(" · ") || "JAM"}</p>
              <p className="mt-0.5 text-xs text-muted">
                Dibagikan {tgl(k.dibuat_pada)}
                {k.status === "terbit" && peninjau && peninjau.id !== k.user_id ? ` · disetujui ${peninjau.nama}` : ""}
              </p>
            </div>
          </section>
          <AksiKarya id={k.id} status={k.status} bolehTinjau={isStaff(me)} bolehUbah={bolehUbah(me, k)} />
          {publikAktif && (me.peran === "admin" || milikku) && (
            <PublikKarya
              id={k.id}
              admin={me.peran === "admin"}
              terbit={k.status === "terbit"}
              izin={k.izin_publik === "ya"}
              tampil={k.tampil_publik === "ya" && k.status === "terbit"}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
