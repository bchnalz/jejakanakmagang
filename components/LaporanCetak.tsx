import type { User } from "@/lib/db";
import type { KegiatanLengkap } from "@/lib/data";
import type { Periode } from "@/lib/laporan";
import { hari, mingguKe, mondayOf, tanggalPanjang, tanggalPendek } from "@/lib/week";

// Paper sizes in mm. Left margin is wider to leave room for staples.
export const KERTAS = {
  B5: { w: 176, h: 250, fotoH: 64 },
  A4: { w: 210, h: 297, fotoH: 78 },
} as const;
export type Ukuran = keyof typeof KERTAS;
const M = { top: 10, right: 10, bottom: 10, left: 20 };

export function ukuranDari(q: string | undefined, bawaan: string): Ukuran {
  return q === "A4" || q === "B5" ? q : bawaan === "A4" ? "A4" : "B5";
}

/** Page CSS for the print and "Save as PDF" output. Rendered once per page. */
export function CetakStyle({ ukuran }: { ukuran: Ukuran }) {
  const k = KERTAS[ukuran];
  const css = `
    @page { size: ${k.w}mm ${k.h}mm; margin: ${M.top}mm ${M.right}mm ${M.bottom}mm ${M.left}mm; }
    .sheet { width: ${k.w}mm; min-height: ${k.h}mm; padding: ${M.top}mm ${M.right}mm ${M.bottom}mm ${M.left}mm; }
    .foto-cell { height: ${k.fotoH}mm; }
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
    <header className="mb-3 border-b-2 border-black pb-2 text-center">
      <div className="text-[9pt] uppercase tracking-wider">{instansi}</div>
      <div className="text-[12pt] font-bold uppercase">{sub}</div>
    </header>
  );
}

const td = "border border-black px-1.5 py-1 align-top";

/**
 * One intern's printed report for a week or a month: the activity table with the
 * mentor's signature box, then photo pages (6 per page). The same markup is the PDF.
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
  const fotos = foto ? items.flatMap((it) => it.fotos.map((f) => ({ ...f, kegiatan: it }))) : [];
  const halamanFoto: (typeof fotos)[] = [];
  for (let i = 0; i < fotos.length; i += 6) halamanFoto.push(fotos.slice(i, i + 6));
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
        <Kop instansi={instansi} sub={periode.judul} />
        <table className="mb-3 text-[9pt]">
          <tbody>
            {identitas.map(([a, b]) => (
              <tr key={a}>
                <td className="w-24 pr-2 align-top">{a}</td>
                <td className="pr-1 align-top">:</td>
                <td className="font-semibold">{b || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table className="w-full border-collapse text-[9pt]">
          <thead>
            <tr className="bg-[#eef3f3]">
              <th className="w-[19%] border border-black px-1.5 py-1 text-left">Hari / Tanggal</th>
              <th className="w-[13%] border border-black px-1.5 py-1 text-left">Jam</th>
              <th className="w-[17%] border border-black px-1.5 py-1 text-left">Ruangan</th>
              <th className="border border-black px-1.5 py-1 text-left">Uraian kegiatan</th>
            </tr>
          </thead>
          <tbody>
            {days.flatMap((d, idx) => {
              const rows: React.ReactNode[] = [];
              // Monthly report: a band at the start of every week.
              if (bulanan && (idx === 0 || mondayOf(d) !== mondayOf(days[idx - 1]))) {
                const n = mingguKe(mondayOf(d), owner.tgl_mulai);
                rows.push(
                  <tr key={`w-${d}`} className="break-inside-avoid bg-[#f6f8f8]">
                    <td colSpan={4} className="border border-black px-1.5 py-0.5 text-[8.5pt] font-semibold">
                      {n && n > 0 ? `Minggu ke-${n}` : "Minggu"} · mulai {tanggalPendek(mondayOf(d) < periode.mulai ? periode.mulai : mondayOf(d))}
                    </td>
                  </tr>,
                );
              }
              const list = items.filter((x) => x.tanggal === d);
              if (list.length === 0) {
                rows.push(
                  <tr key={d} className="break-inside-avoid">
                    <td className={td}>{hari(d)}, {tanggalPendek(d)}</td>
                    <td className={td}>–</td>
                    <td className={td}>–</td>
                    <td className={`${td} italic text-neutral-500`}>Tidak ada catatan</td>
                  </tr>,
                );
                return rows;
              }
              list.forEach((x, i) =>
                rows.push(
                  <tr key={x.id} className="break-inside-avoid">
                    {i === 0 && <td rowSpan={list.length} className={td}>{hari(d)}, {tanggalPendek(d)}</td>}
                    <td className={`${td} whitespace-nowrap`}>{x.jam_mulai || x.jam_selesai ? `${x.jam_mulai}–${x.jam_selesai}` : "–"}</td>
                    <td className={`${td} break-words`}>{x.ruangan || "–"}</td>
                    <td className={`${td} whitespace-pre-wrap`}>
                      {x.kategori && <span className="font-semibold">[{x.kategori}] </span>}
                      {x.uraian}
                      {x.fotos.length > 0 && <span className="text-neutral-500"> (foto: {x.fotos.length})</span>}
                    </td>
                  </tr>,
                ),
              );
              return rows;
            })}
          </tbody>
        </table>

        <p className="mt-2 text-[8.5pt] text-neutral-600">
          Hari terisi {terisi} dari {days.length} · {items.length} kegiatan · {jumlahFoto} foto
          {!foto && jumlahFoto > 0 ? " (dokumentasi foto tidak disertakan)" : ""}
        </p>

        <div className="mt-6 flex justify-end break-inside-avoid">
          <div className="w-56 text-center text-[9pt]">
            <div>Mengetahui,</div>
            <div>Pembimbing</div>
            <div className="h-16" />
            <div className="border-t border-black pt-1 font-semibold">{pembimbing || " "}</div>
          </div>
        </div>
      </section>

      {halamanFoto.map((page, p) => (
        <section key={p} className="sheet break mx-auto mt-6 bg-white shadow-lg print:mt-0">
          <Kop instansi={instansi} sub={`Dokumentasi Kegiatan · ${owner.nama}${halamanFoto.length > 1 ? ` (${p + 1}/${halamanFoto.length})` : ""}`} />
          <div className="grid grid-cols-2 gap-[3mm]">
            {page.map((f) => (
              <figure key={f.id} className="break-inside-avoid">
                <div className="foto-cell overflow-hidden border border-black bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/foto/${f.id}`} alt="" className="size-full object-cover" data-cetak-foto="" />
                </div>
                <figcaption className="mt-1 text-[8pt] leading-tight">
                  <span className="font-semibold">{hari(f.kegiatan.tanggal)}, {tanggalPanjang(f.kegiatan.tanggal)}{f.kegiatan.ruangan ? ` · ${f.kegiatan.ruangan}` : ""}</span>
                  <br />
                  {(f.keterangan || f.kegiatan.uraian).slice(0, 80)}
                  {(f.keterangan || f.kegiatan.uraian).length > 80 ? "…" : ""}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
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
