import type { User } from "@/lib/db";
import type { KegiatanLengkap } from "@/lib/data";
import type { Periode } from "@/lib/laporan";
import { hari, mingguKe, mondayOf, tanggalPendek } from "@/lib/week";

// Paper sizes in mm. Left margin is wider to leave room for staples.
export const KERTAS = {
  B5: { w: 176, h: 250, fotoW: 16, fotoH: 12 },
  A4: { w: 210, h: 297, fotoW: 19, fotoH: 14 },
} as const;
export type Ukuran = keyof typeof KERTAS;
const M_BIASA = { top: 10, right: 10, bottom: 10, left: 20 };
/** Tight margins for the newspaper-style weekly report: just room for staples on the left. */
const M_RAPAT = { top: 7, right: 6, bottom: 7, left: 10 };

export function ukuranDari(q: string | undefined, bawaan: string): Ukuran {
  return q === "A4" || q === "B5" ? q : bawaan === "A4" ? "A4" : "B5";
}

/** Page CSS for the print and "Save as PDF" output. Rendered once per page. */
export function CetakStyle({ ukuran, rapat, kaki }: { ukuran: Ukuran; rapat?: boolean; /** Running footer on every printed sheet, before the page number. */ kaki?: string }) {
  const k = KERTAS[ukuran];
  const M = rapat ? M_RAPAT : M_BIASA;
  const css = `
    @page { size: ${k.w}mm ${k.h}mm; margin: ${M.top}mm ${M.right}mm ${M.bottom}mm ${M.left}mm;${kaki ? ` @bottom-right { content: ${JSON.stringify(kaki + " · Hal. ")} counter(page) " dari " counter(pages); font: 6.5pt Arial, sans-serif; color: #555; vertical-align: top; padding-top: 1.5mm; }` : ""} }
    .sheet { width: ${k.w}mm; min-height: ${k.h}mm; padding: ${M.top}mm ${M.right}mm ${M.bottom}mm ${M.left}mm; }
    .foto-grid { grid-template-columns: repeat(2, ${k.fotoW}mm); }
    .foto-kecil { width: ${k.fotoW}mm; height: ${k.fotoH}mm; }
    .koran-foto { width: ${3 * (k.fotoW + 3) + 1}mm; }
    .koran-foto-grid { grid-template-columns: repeat(3, 1fr); }
    .foto-koran { width: 100%; height: ${k.fotoH + 3}mm; }
    .sampul-isi { height: ${k.h - M.top - M.bottom - 1}mm; }
    .kolase { height: ${Math.round((k.w - M.left - M.right) * 0.36)}mm; }
    .koran-2kol { column-count: 2; column-gap: 4mm; column-rule: 0.4px solid #999; }
    .koran-2kol .foto-koran { height: ${k.fotoH + 3}mm; }
    @media print {
      html, body { background: #fff !important; }
      .sheet { width: auto; min-height: 0; padding: 0; margin: 0 !important; box-shadow: none !important; }
      .break { break-before: page; }
    }
  `;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

export function Kop({ instansi, sub }: { instansi: string; sub: string }) {
  return (
    <header className="mb-2 border-b-2 border-black pb-1.5 text-center">
      <div className="text-[9pt] uppercase tracking-wider">{instansi}</div>
      <div className="text-[11pt] font-bold uppercase">{sub}</div>
    </header>
  );
}

/** Activity text without empty lines: steps keep their own line, blank gaps go. */
function rapat(t: string) {
  return t.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
}

function jamDari(x: KegiatanLengkap) {
  return x.jam_mulai || x.jam_selesai ? `${x.jam_mulai.replace(":", ".")}–${x.jam_selesai.replace(":", ".")}` : "";
}

/**
 * One intern's printed report for a week or a month, as compact day blocks that
 * flow across the page (no table). Photos, when included, are small thumbnails
 * beside each activity, so a week usually fits on one or two sheets.
 */
export function LaporanCetak({
  owner,
  instansi,
  periode,
  label,
  days,
  items,
  foto,
  pisahHalaman,
}: {
  owner: User;
  pembimbing?: string;
  instansi: string;
  periode: Periode;
  label: string;
  days: string[];
  items: KegiatanLengkap[];
  foto: boolean;
  /** Start on a new page (every intern after the first in a cohort export). */
  pisahHalaman?: boolean;
}) {
  const bulanan = periode.jenis === "bulan";
  const ke = mingguKe(periode.mulai, owner.tgl_mulai);
  const terisi = new Set(items.map((k) => k.tanggal)).size;
  const jumlahFoto = items.reduce((n, k) => n + k.fotos.length, 0);

  const identitas: [string, string][] = [
    ["Nama", owner.nama],
    ["Sekolah", owner.sekolah],
    [bulanan ? "Bulan" : "Periode", bulanan ? label : `${ke && ke > 0 ? `Minggu ke-${ke} · ` : ""}${label}`],
    ["Jurusan", owner.jurusan],
  ];

  return (
    <section className={`sheet mx-auto mt-6 bg-white shadow-lg print:mt-0 ${pisahHalaman ? "break" : ""}`}>
      <Kop instansi={instansi} sub={periode.judul} />
      <div className="mb-2 grid grid-cols-2 gap-x-4 text-[8.5pt] leading-tight">
        {identitas.map(([a, b]) => (
          <div key={a}>
            {a}: <span className="font-semibold">{b || "–"}</span>
          </div>
        ))}
      </div>

      <div className="border-t border-black">
        {days.map((d, idx) => {
          const list = items.filter((x) => x.tanggal === d);
          const awalMinggu = bulanan && (idx === 0 || mondayOf(d) !== mondayOf(days[idx - 1]));
          const n = awalMinggu ? mingguKe(mondayOf(d), owner.tgl_mulai) : null;
          return (
            <div key={d}>
              {awalMinggu && (
                <div className="mt-1.5 bg-[#eef3f3] px-1 py-0.5 text-[8pt] font-semibold">
                  {n && n > 0 ? `Minggu ke-${n}` : "Minggu"} · mulai {tanggalPendek(mondayOf(d) < periode.mulai ? periode.mulai : mondayOf(d))}
                </div>
              )}
              {list.length === 0 ? (
                <div className="break-inside-avoid border-b border-neutral-400 py-1 text-[8.5pt]">
                  <span className="font-bold">{hari(d)}, {tanggalPendek(d)}</span>
                  <span className="italic text-neutral-500"> · tidak ada catatan</span>
                </div>
              ) : (
                <div className="border-b border-neutral-400 py-1">
                  <div className="break-after-avoid font-bold">{hari(d)}, {tanggalPendek(d)}</div>
                  {list.map((x) => {
                    const fs = foto ? x.fotos : [];
                    const meta = [jamDari(x), x.ruangan, x.kategori && `[${x.kategori}]`].filter(Boolean).join(" · ");
                    return (
                      <div key={x.id} className={`mt-0.5 pl-2 ${fs.length ? "flex items-start gap-[3mm]" : ""}`}>
                        <div className="min-w-0 flex-1">
                          {meta && <span className="font-semibold">{meta} — </span>}
                          <span className="whitespace-pre-line">{rapat(x.uraian)}</span>
                          {!foto && x.fotos.length > 0 && <span className="text-neutral-500"> (foto: {x.fotos.length})</span>}
                        </div>
                        {fs.length > 0 && (
                          <div className="foto-grid grid shrink-0 gap-[1mm]">
                            {fs.map((f) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img key={f.id} src={`/api/foto/${f.id}`} alt="" className="foto-kecil border border-neutral-500 object-cover" data-cetak-foto="" />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-1.5 text-[8pt] text-neutral-600">
        Hari terisi {terisi} dari {days.length} · {items.length} kegiatan · {jumlahFoto} foto
        {!foto && jumlahFoto > 0 ? " (foto tidak disertakan)" : ""}
      </p>
    </section>
  );
}

/** Wrapper with the report typography. */
export function KertasCetak({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[9.5pt] leading-snug text-black" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      {children}
    </div>
  );
}
