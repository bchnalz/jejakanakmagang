import type { User } from "@/lib/db";
import type { KegiatanLengkap } from "@/lib/data";
import type { Periode } from "@/lib/laporan";
import { hari, mingguKe, mondayOf, tanggalPendek } from "@/lib/week";

// Paper sizes and margins in mm. The activity report always prints on Legal with
// thin margins; B5/A4 (wider left margin for staples) remain for the attendance prints.
export const KERTAS = {
  B5: { w: 176, h: 250, m: { top: 10, right: 10, bottom: 10, left: 20 } },
  A4: { w: 210, h: 297, m: { top: 10, right: 10, bottom: 10, left: 20 } },
  Legal: { w: 216, h: 356, m: { top: 6, right: 6, bottom: 6, left: 6 } },
} as const;
export type Ukuran = keyof typeof KERTAS;
/** Paper of the activity report (weekly, monthly, cohort). */
export const KERTAS_LAPORAN: Ukuran = "Legal";

export function ukuranDari(q: string | undefined, bawaan: string): Ukuran {
  return q === "A4" || q === "B5" ? q : bawaan === "A4" ? "A4" : "B5";
}

/** Page CSS for the print and "Save as PDF" output. Rendered once per page. */
export function CetakStyle({ ukuran }: { ukuran: Ukuran }) {
  const { w, h, m } = KERTAS[ukuran];
  const css = `
    @page { size: ${w}mm ${h}mm; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; }
    .sheet { width: ${w}mm; min-height: ${h}mm; padding: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; }
    .sheet-pas { height: ${h}mm; overflow: hidden; }
    @media print {
      html, body { background: #fff !important; }
      .sheet { width: auto; min-height: 0; padding: 0; margin: 0 !important; box-shadow: none !important; }
      .sheet-pas { height: ${h - m.top - m.bottom}mm; }
      .break { break-before: page; }
    }
  `;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

export function Kop({ instansi, sub }: { instansi: string; sub: string }) {
  return (
    <header className="mb-3 border-b-2 border-black pb-2 text-center">
      <div className="text-[9pt] uppercase tracking-wider">{instansi}</div>
      <div className="text-[12pt] font-bold uppercase">{sub}</div>
    </header>
  );
}

/** One-line letterhead for the activity report: title left, institution right. */
function KopRingkas({ instansi, judul, tinggi }: { instansi: string; judul: string; tinggi?: number }) {
  return (
    <header
      className="mb-[2mm] flex items-end justify-between gap-3 border-b-[1.5pt] border-black pb-[1mm]"
      style={tinggi ? { height: `${tinggi}mm` } : undefined}
    >
      <div className="text-[11pt] font-bold uppercase leading-tight">{judul}</div>
      <div className="text-right text-[7.5pt] uppercase leading-tight tracking-wide">{instansi}</div>
    </header>
  );
}

const jam = (x: KegiatanLengkap) => (x.jam_mulai || x.jam_selesai ? `${x.jam_mulai}–${x.jam_selesai}` : "");

// Photo page geometry (mm) for Legal with 6 mm margins.
const FOTO = { lebar: 204, tinggi: 344, kop: 9, gap: 1.5, maks: 48 };

/**
 * Lays out n photos on a single page: tries 1 to 6 columns and keeps the one with
 * the largest photos, favouring cells close to a phone photo (4:3 or 3:4) so little
 * is cropped. Photos fill the page height; captions shrink as the grid gets denser.
 */
function tataKolase(n: number) {
  const area = FOTO.tinggi - FOTO.kop - 2;
  let best = { kol: 1, foto: 0, ket: 9.4, skor: -1 };
  for (let kol = 1; kol <= 6; kol++) {
    const baris = Math.ceil(n / kol);
    const ket = kol <= 2 ? 9.4 : kol <= 4 ? 8.1 : 4.8;
    const lebar = (FOTO.lebar - (kol - 1) * FOTO.gap) / kol;
    const foto = (area - (baris - 1) * FOTO.gap) / baris - ket;
    if (foto < 10) continue;
    const r = lebar / foto;
    const pas = r > 4 / 3 ? (4 / 3) / r : r < 3 / 4 ? r / (3 / 4) : 1;
    const skor = lebar * foto * pas;
    if (skor > best.skor) best = { kol, foto, ket, skor };
  }
  return best;
}

/**
 * One intern's printed report for a week or a month on Legal paper: a compact
 * day-by-day list (no table), the signature boxes, then all photos as a captioned
 * collage on one page. The same markup is the PDF.
 */
export function LaporanCetak({
  owner,
  pembimbing,
  instansi,
  periode,
  label,
  days,
  items,
  foto,
  pisahHalaman,
}: {
  owner: User;
  pembimbing: string;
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
  const semuaFoto = foto ? items.flatMap((it) => it.fotos.map((f) => ({ ...f, kegiatan: it }))) : [];
  const fotos = semuaFoto.slice(0, FOTO.maks);
  const sisaFoto = semuaFoto.length - fotos.length;
  const kolase = tataKolase(fotos.length);
  const terisi = new Set(items.map((k) => k.tanggal)).size;
  const jumlahFoto = items.reduce((n, k) => n + k.fotos.length, 0);

  const identitas: [string, string][] = [
    ["Nama", owner.nama],
    ["Sekolah", owner.sekolah],
    ["Jurusan", owner.jurusan],
    ...(bulanan ? [] : [["Minggu ke-", ke && ke > 0 ? String(ke) : "–"] as [string, string]]),
    ["Periode", label],
  ];

  return (
    <>
      <section className={`sheet mx-auto mt-6 bg-white shadow-lg print:mt-0 ${pisahHalaman ? "break" : ""}`}>
        <KopRingkas instansi={instansi} judul={periode.judul} />
        <div className="mb-[2mm] flex flex-wrap gap-x-5 gap-y-0.5 text-[9pt] leading-tight">
          {identitas.map(([a, b]) => (
            <div key={a}>
              <span className="text-neutral-600">{a}{a.endsWith("-") ? "" : ":"}</span> <span className="font-semibold">{b || "–"}</span>
            </div>
          ))}
        </div>

        <div className="text-[9pt] leading-snug">
          {days.map((d, idx) => {
            const awalMinggu = bulanan && (idx === 0 || mondayOf(d) !== mondayOf(days[idx - 1]));
            const n = awalMinggu ? mingguKe(mondayOf(d), owner.tgl_mulai) : null;
            const list = items.filter((x) => x.tanggal === d);
            return (
              <div key={d}>
                {awalMinggu && (
                  <div className="mt-[1.5mm] mb-[0.5mm] text-[8pt] font-bold uppercase tracking-wide text-neutral-700">
                    {n && n > 0 ? `Minggu ke-${n}` : "Minggu"} · mulai {tanggalPendek(mondayOf(d) < periode.mulai ? periode.mulai : mondayOf(d))}
                  </div>
                )}
                <div className="grid break-inside-avoid grid-cols-[23mm_1fr] gap-x-[2mm] border-t border-neutral-400 py-[0.8mm]">
                  <div className="font-bold leading-tight">
                    {hari(d)}
                    <div className="text-[8pt] font-normal text-neutral-600">{tanggalPendek(d)}</div>
                  </div>
                  <div>
                    {list.length === 0 ? (
                      <div className="italic text-neutral-500">Tidak ada catatan</div>
                    ) : (
                      list.map((x) => (
                        <div key={x.id} className="whitespace-pre-wrap">
                          {(jam(x) || x.ruangan) && (
                            <span className="font-semibold tabular-nums">
                              {[jam(x), x.ruangan].filter(Boolean).join(" · ")}
                              {" — "}
                            </span>
                          )}
                          {x.kategori && <span className="font-semibold">[{x.kategori}] </span>}
                          {x.uraian}
                          {x.fotos.length > 0 && <span className="text-neutral-500"> ({x.fotos.length} foto)</span>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="border-t border-neutral-400 pt-[0.8mm] text-[8pt] text-neutral-600">
          Hari terisi {terisi} dari {days.length} · {items.length} kegiatan · {jumlahFoto} foto
          {!foto && jumlahFoto > 0 ? " (dokumentasi foto tidak disertakan)" : ""}
        </p>

        <div className="mt-[4mm] flex break-inside-avoid justify-between text-center text-[9pt]">
          {[
            ["Instruktur", ""],
            ["Pembimbing", pembimbing],
          ].map(([peran, nama]) => (
            <div key={peran} className="w-52">
              <div>Mengetahui,</div>
              <div>{peran}</div>
              <div className="h-14" />
              <div className="border-t border-dotted border-black pt-0.5 font-semibold">{nama || "\u00a0"}</div>
            </div>
          ))}
        </div>
      </section>

      {fotos.length > 0 && (
        <section className="sheet sheet-pas break mx-auto mt-6 bg-white shadow-lg print:mt-0">
          <KopRingkas
            instansi={instansi}
            tinggi={FOTO.kop - 2}
            judul={`Dokumentasi · ${owner.nama}${sisaFoto > 0 ? ` (${fotos.length} dari ${semuaFoto.length} foto)` : ""}`}
          />
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${kolase.kol}, minmax(0, 1fr))`,
              gridAutoRows: `${kolase.foto + kolase.ket}mm`,
              gap: `${FOTO.gap}mm`,
            }}
          >
            {fotos.map((f, i) => {
              const ket = f.keterangan || f.kegiatan.uraian;
              // The last photo stretches over the empty cells of the final row.
              const sisa = kolase.kol - (fotos.length % kolase.kol || kolase.kol);
              const span = i === fotos.length - 1 && sisa > 0 ? { gridColumn: `span ${sisa + 1}` } : undefined;
              return (
                <figure key={f.id} className="flex min-w-0 flex-col overflow-hidden" style={span}>
                  <div className="overflow-hidden bg-neutral-100" style={{ height: `${kolase.foto}mm` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/foto/${f.id}`} alt="" className="size-full object-cover" data-cetak-foto="" />
                  </div>
                  <figcaption
                    className="overflow-hidden pt-[0.3mm] leading-[1.15]"
                    style={{
                      maxHeight: `${kolase.ket}mm`,
                      fontSize: kolase.kol <= 2 ? "7.5pt" : kolase.kol <= 4 ? "6.5pt" : "5.5pt",
                      display: "-webkit-box",
                      WebkitBoxOrient: "vertical",
                      WebkitLineClamp: kolase.kol <= 4 ? 3 : 2,
                    }}
                  >
                    <span className="font-bold">
                      {hari(f.kegiatan.tanggal).slice(0, 3)}, {tanggalPendek(f.kegiatan.tanggal)}
                      {f.kegiatan.ruangan ? ` · ${f.kegiatan.ruangan}` : ""}
                    </span>{" "}
                    {ket}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      )}
    </>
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
