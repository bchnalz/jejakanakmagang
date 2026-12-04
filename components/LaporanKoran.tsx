import type { User } from "@/lib/db";
import type { KegiatanLengkap } from "@/lib/data";
import type { Periode } from "@/lib/laporan";
import { hari, mingguKe, tanggalPanjang } from "@/lib/week";

function rapat(t: string) {
  return t.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
}

function jamDari(x: KegiatanLengkap) {
  return x.jam_mulai || x.jam_selesai ? `${x.jam_mulai.replace(":", ".")}–${x.jam_selesai.replace(":", ".")}` : "";
}

/** A headline from the day's first activity: its first clause, cut at a word. */
function judulHari(list: KegiatanLengkap[]) {
  const t = rapat(list[0].uraian).replace(/^\d+\.\s*/, "");
  let j = t.split(/[,:;\n(]|\.\s+(?=[A-Z])|\.$/)[0].trim();
  if (j.length > 70) j = j.slice(0, 70).replace(/\s+\S*$/, "") + "…";
  return j.charAt(0).toUpperCase() + j.slice(1);
}

function ruanganHari(list: KegiatanLengkap[]) {
  const r = [...new Set(list.flatMap((x) => x.ruangan.split(/,\s*/)).map((s) => s.trim()).filter(Boolean))];
  return r.length > 3 ? `${r.slice(0, 3).join(", ")} dll.` : r.join(", ");
}

/**
 * Newspaper-style variant of the printed report: masthead, two columns, a headline
 * per day, and photos set in the column. `varian` 1 = small photo grid under each
 * activity, 2 = one lead photo per day plus small ones.
 */
export function LaporanKoran({
  owner,
  instansi,
  periode,
  label,
  days,
  items,
  foto,
  varian = 1,
}: {
  owner: User;
  instansi: string;
  periode: Periode;
  label: string;
  days: string[];
  items: KegiatanLengkap[];
  foto: boolean;
  varian?: 1 | 2;
}) {
  const ke = mingguKe(periode.mulai, owner.tgl_mulai);
  const terisi = new Set(items.map((k) => k.tanggal)).size;
  const jumlahFoto = items.reduce((n, k) => n + k.fotos.length, 0);
  const kosong = days.filter((d) => !items.some((x) => x.tanggal === d));
  const serif = { fontFamily: "Georgia, 'Times New Roman', serif" };

  return (
    <section className="sheet koran mx-auto mt-6 bg-white shadow-lg print:mt-0" style={serif}>
      <header className="text-center">
        <div className="flex items-end justify-between border-b border-black pb-0.5 text-[7pt] uppercase tracking-wider" style={{ fontFamily: "Arial, sans-serif" }}>
          <span>{instansi}</span>
          <span>{ke && ke > 0 ? `Edisi minggu ke-${ke}` : "Edisi mingguan"}</span>
        </div>
        <div className="py-1 text-[20pt] font-bold leading-none tracking-tight">Jejak Anak Magang</div>
        <div className="border-y-[3px] border-double border-black py-0.5 text-[7.5pt]" style={{ fontFamily: "Arial, sans-serif" }}>
          <span className="font-bold">{owner.nama}</span> · {owner.sekolah || "–"} · {owner.jurusan || "–"} · {label}
        </div>
      </header>

      <div className="koran-kolom mt-2 text-[8.5pt] leading-[1.27]">
        {days.map((d) => {
          const list = items.filter((x) => x.tanggal === d);
          if (list.length === 0) return null;
          const semua = foto ? list.flatMap((x) => x.fotos) : [];
          const utama = varian === 2 ? semua[0] : undefined;
          return (
            <article key={d} className="mb-2.5">
              <div className="text-[7pt] font-bold uppercase tracking-widest" style={{ fontFamily: "Arial, sans-serif" }}>
                {hari(d)}, {tanggalPanjang(d)}
              </div>
              <h2 className="break-after-avoid text-[11.5pt] font-bold leading-tight">{judulHari(list)}</h2>
              <div className="mb-1 break-after-avoid border-b border-neutral-400 pb-0.5 text-[7.5pt] italic text-neutral-700">
                {list.length} kegiatan · {ruanganHari(list)}
              </div>
              {utama && (
                <figure className="mb-1 break-inside-avoid">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/foto/${utama.id}`} alt="" className="foto-utama w-full object-cover" data-cetak-foto="" />
                </figure>
              )}
              {list.map((x) => {
                const fs = foto ? x.fotos.filter((f) => f !== utama) : [];
                const meta = [jamDari(x), x.ruangan, x.kategori && `[${x.kategori}]`].filter(Boolean).join(" · ");
                return (
                  <div key={x.id} className="mb-1">
                    <p className="whitespace-pre-line">
                      {meta && <span className="font-bold" style={{ fontFamily: "Arial, sans-serif", fontSize: "7.5pt" }}>{meta.toUpperCase()} — </span>}
                      {rapat(x.uraian)}
                      {!foto && x.fotos.length > 0 && <span className="text-neutral-500"> (foto: {x.fotos.length})</span>}
                    </p>
                    {fs.length > 0 && (
                      <div className="mt-0.5 grid break-inside-avoid grid-cols-3 gap-[1mm]">
                        {fs.map((f) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={f.id} src={`/api/foto/${f.id}`} alt="" className="foto-koran w-full object-cover" data-cetak-foto="" />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </article>
          );
        })}
      </div>

      <footer className="mt-1 border-t border-black pt-0.5 text-[7pt] text-neutral-600" style={{ fontFamily: "Arial, sans-serif" }}>
        Hari terisi {terisi} dari {days.length} · {items.length} kegiatan · {jumlahFoto} foto
        {kosong.length > 0 && ` · tanpa catatan: ${kosong.map((d) => hari(d)).join(", ")}`}
        {!foto && jumlahFoto > 0 ? " · foto tidak disertakan" : ""}
      </footer>
    </section>
  );
}
