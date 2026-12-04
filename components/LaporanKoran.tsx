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
 * Newspaper-style printed report (after Indonesian dailies such as Kompas):
 * nameplate, byline, a headline per day, and each activity as a full-width row
 * with its steps one per line and small photos with a caption on the right.
 */
export function LaporanKoran({
  owner,
  instansi,
  periode,
  label,
  days,
  items,
  foto,
}: {
  owner: User;
  instansi: string;
  periode: Periode;
  label: string;
  days: string[];
  items: KegiatanLengkap[];
  foto: boolean;
}) {
  const ke = mingguKe(periode.mulai, owner.tgl_mulai);
  const terisi = new Set(items.map((k) => k.tanggal)).size;
  const jumlahFoto = items.reduce((n, k) => n + k.fotos.length, 0);
  const kosong = days.filter((d) => !items.some((x) => x.tanggal === d));
  const serif = { fontFamily: "Georgia, 'Times New Roman', serif" };
  const sans = { fontFamily: "Arial, Helvetica, sans-serif" };

  return (
    <section className="sheet koran mx-auto mt-6 bg-white shadow-lg print:mt-0" style={serif}>
      <header>
        <div className="flex justify-between text-[6.5pt] uppercase tracking-wider" style={sans}>
          <span>{instansi}</span>
          <span>{ke && ke > 0 ? `Minggu ke-${ke} · ` : ""}{label}</span>
        </div>
        <div className="text-center text-[26pt] font-bold leading-[1.05] tracking-[-0.02em]">Jejak Anak Magang</div>
        <div className="flex justify-between border-t-[2.5px] border-b border-black py-[0.6mm] text-[7pt]" style={sans}>
          <span className="font-bold uppercase tracking-wider">{periode.judul}</span>
          <span>
            Oleh <span className="font-bold uppercase">{owner.nama}</span> · {owner.sekolah || "–"} · {owner.jurusan || "–"}
          </span>
        </div>
      </header>

      <div className="mt-[1.5mm] text-[8.3pt] leading-[1.22]">
        {days.map((d) => {
          const list = items.filter((x) => x.tanggal === d);
          if (list.length === 0) return null;
          return (
            <article key={d} className="mb-[2mm]">
              <div className="break-after-avoid border-t-[2px] border-black pt-[0.5mm] text-[6.5pt] font-bold uppercase tracking-wider" style={sans}>
                {hari(d)}, {tanggalPanjang(d)}
              </div>
              <h2 className="mb-[0.8mm] break-after-avoid text-[10pt] font-bold leading-[1.1]">{judulHari(list)}</h2>
              {list.map((x) => {
                const fs = foto ? x.fotos : [];
                const tempat = [x.ruangan, jamDari(x)].filter(Boolean).join(", ");
                return (
                  <div key={x.id} className={`mb-[1mm] ${fs.length ? "flex items-start gap-[3mm]" : ""}`}>
                    <p className="min-w-0 flex-1 whitespace-pre-line">
                      {tempat && <span className="text-[7pt] font-bold uppercase" style={sans}>{tempat} — </span>}
                      {x.kategori && <span className="italic">[{x.kategori}] </span>}
                      {rapat(x.uraian)}
                      {!foto && x.fotos.length > 0 && <span className="text-neutral-500"> (foto: {x.fotos.length})</span>}
                    </p>
                    {fs.length > 0 && (
                      <figure className="koran-foto shrink-0">
                        <div className="koran-foto-grid grid gap-[0.8mm]">
                          {fs.map((f) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={f.id} src={`/api/foto/${f.id}`} alt="" className="foto-koran object-cover" data-cetak-foto="" />
                          ))}
                        </div>
                        <figcaption className="mt-[0.3mm] text-[6pt] leading-tight text-neutral-700" style={sans}>
                          {fs.map((f) => f.keterangan).filter(Boolean).join("; ") || `Dok. ${x.ruangan || "kegiatan"}`}
                        </figcaption>
                      </figure>
                    )}
                  </div>
                );
              })}
            </article>
          );
        })}
      </div>

      <footer className="mt-[1mm] border-t border-black pt-[0.5mm] text-[6.5pt] text-neutral-600" style={sans}>
        Hari terisi {terisi} dari {days.length} · {items.length} kegiatan · {jumlahFoto} foto
        {kosong.length > 0 && ` · tanpa catatan: ${kosong.map((d) => hari(d)).join(", ")}`}
        {!foto && jumlahFoto > 0 ? " · foto tidak disertakan" : ""}
      </footer>
    </section>
  );
}
