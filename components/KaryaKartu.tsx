import Link from "next/link";
import { isYoutubeId, STATUS_LABEL, youtubeThumb } from "@/lib/pustaka";
import type { Potongan } from "@/lib/cari";

export type Kartu = {
  id: string; judul: string; jenis: string; kategori: string; angkatan: string; ringkasan: string;
  youtube_id: string; status: string; penulis: string; sampul: string;
};

export const JenisIcon = ({ jenis, size = 18 }: { jenis: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {jenis === "video" ? (
      <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m10 9 5 3-5 3z" /></>
    ) : jenis === "gambar" ? (
      <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>
    ) : (
      <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>
    )}
  </svg>
);

const JENIS_LABEL: Record<string, string> = { tulisan: "Tulisan", gambar: "Gambar", video: "Video" };

const STATUS_WARNA: Record<string, string> = {
  menunggu: "bg-mint text-teal",
  ditolak: "bg-blush text-teal-700",
};

/** Text with the search words highlighted. Plain React text: nothing is parsed as HTML. */
export function Sorot({ p }: { p: Potongan }) {
  return (
    <>
      {p.map((x, i) => (x.kena ? <mark key={i} className="rounded bg-salmon/35 px-0.5 text-ink">{x.t}</mark> : x.t))}
    </>
  );
}

export function KaryaKartu({ k, cuplikan, publik, href }: { k: Kartu; cuplikan?: Potongan | null; publik?: boolean; href?: string }) {
  const cover = !!(k.sampul || k.youtube_id);
  return (
    <Link href={href ?? `/perpustakaan/${k.id}`} className="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-[16/10] overflow-hidden bg-teal-50">
        {k.sampul ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={href ? `/api/pustaka/gambar/${k.sampul}` : `/api/karya-gambar/${k.sampul}`} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : isYoutubeId(k.youtube_id) ? (
          // A background, not an <img>: if YouTube's thumbnail can't load, the gradient stays instead of a broken-image icon.
          <div
            className="size-full bg-gradient-to-br from-teal to-teal-700 bg-cover bg-center transition duration-500 group-hover:scale-[1.03]"
            style={{ backgroundImage: `url("${youtubeThumb(k.youtube_id)}"), linear-gradient(135deg, var(--color-teal), var(--color-teal-700))` }}
          />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-mint to-teal-50 p-5 text-teal">
            <p className="line-clamp-3 text-center text-lg font-extrabold leading-snug">{k.judul}</p>
          </div>
        )}
        <span className="chip absolute left-3 top-3 gap-1 bg-white/90 text-teal shadow-sm backdrop-blur">
          <JenisIcon jenis={k.jenis} size={13} /> {JENIS_LABEL[k.jenis] ?? k.jenis}
        </span>
        {k.jenis === "video" && cover && (
          <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
            <span className="grid size-12 place-items-center rounded-full bg-teal/80 text-white shadow-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </span>
        )}
        {publik && (
          <span className="chip absolute right-3 top-3 bg-teal/85 text-white shadow-sm backdrop-blur" title="Tampil di halaman publik">Publik</span>
        )}
        {k.status !== "terbit" && (
          <span className={`chip absolute right-3 top-3 shadow-sm ${STATUS_WARNA[k.status] ?? "bg-white text-teal"}`}>{STATUS_LABEL[k.status] ?? k.status}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-bold leading-snug text-ink">{k.judul}</h3>
        {cuplikan ? (
          <p className="mt-1 line-clamp-3 text-sm text-muted"><Sorot p={cuplikan} /></p>
        ) : (
          k.ringkasan && <p className="mt-1 line-clamp-2 text-sm text-muted">{k.ringkasan}</p>
        )}
        <p className="mt-auto pt-3 text-xs font-semibold text-teal">
          {k.penulis}
          {k.angkatan && <span className="font-normal text-muted">{k.penulis ? " · " : ""}Angkatan {k.angkatan}</span>}
          {k.kategori && <span className="font-normal text-muted"> · {k.kategori}</span>}
        </p>
      </div>
    </Link>
  );
}
