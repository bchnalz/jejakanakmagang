import { notFound, redirect } from "next/navigation";
import { canView, getMe } from "@/lib/auth";
import { find, getSettings } from "@/lib/db";
import { hariMinggu, kegiatanMinggu } from "@/lib/data";
import { hari, isDate, mingguKe, mondayOf, rentang, tanggalPanjang, tanggalPendek } from "@/lib/week";
import { PrintToolbar } from "@/components/PrintToolbar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cetak laporan" };

// Paper sizes in mm. Left margin is wider to leave room for staples.
const KERTAS = {
  B5: { w: 176, h: 250, fotoH: 64 },
  A4: { w: 210, h: 297, fotoH: 78 },
} as const;
const M = { top: 10, right: 10, bottom: 10, left: 20 };

export default async function Cetak({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string; minggu: string }>;
  searchParams: Promise<{ ukuran?: string }>;
}) {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  const { userId, minggu } = await params;
  if (!isDate(minggu) || !canView(me.user, userId)) notFound();
  const owner = await find("users", (u) => u.id === userId);
  if (!owner) notFound();

  const settings = await getSettings();
  const { ukuran: q } = await searchParams;
  const ukuran = q === "A4" || q === "B5" ? q : settings.ukuran_kertas === "A4" ? "A4" : "B5";
  const k = KERTAS[ukuran];
  const monday = mondayOf(minggu);
  const items = await kegiatanMinggu(owner.id, monday);
  const days = await hariMinggu(monday, items);
  const pembimbing = owner.pembimbing_id ? await find("users", (u) => u.id === owner.pembimbing_id) : undefined;
  const ke = mingguKe(monday, owner.tgl_mulai);
  const fotos = items.flatMap((it) => it.fotos.map((f) => ({ ...f, kegiatan: it })));
  const halamanFoto: (typeof fotos)[] = [];
  for (let i = 0; i < fotos.length; i += 6) halamanFoto.push(fotos.slice(i, i + 6));
  const innerW = k.w - M.left - M.right;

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

  const Kop = ({ sub }: { sub: string }) => (
    <header className="mb-3 border-b-2 border-black pb-2 text-center">
      <div className="text-[9pt] uppercase tracking-wider">{settings.nama_instansi}</div>
      <div className="text-[12pt] font-bold uppercase">{sub}</div>
    </header>
  );

  return (
    <div className="min-h-dvh bg-[#dfe7e8] pb-10 print:bg-white print:pb-0">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <PrintToolbar ukuran={ukuran} base={`/cetak/${owner.id}/${monday}`} />

      <div className="text-[9.5pt] leading-snug text-black" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
        {/* Halaman 1: rekap kegiatan */}
        <section className="sheet mx-auto mt-6 bg-white shadow-lg print:mt-0">
          <Kop sub="Laporan Kegiatan Mingguan" />
          <table className="mb-3 text-[9pt]">
            <tbody>
              {[
                ["Nama", owner.nama],
                ["Sekolah", owner.sekolah],
                ["Jurusan", owner.jurusan],
                ["Minggu ke-", ke && ke > 0 ? String(ke) : "–"],
                ["Periode", rentang(monday, days.length)],
              ].map(([a, b]) => (
                <tr key={a}>
                  <td className="w-24 pr-2 align-top">{a}</td>
                  <td className="pr-1 align-top">:</td>
                  <td className="font-semibold">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="w-full border-collapse text-[9pt]" style={{ maxWidth: `${innerW}mm` }}>
            <thead>
              <tr className="bg-[#eef3f3]">
                <th className="w-[19%] border border-black px-1.5 py-1 text-left">Hari / Tanggal</th>
                <th className="w-[13%] border border-black px-1.5 py-1 text-left">Jam</th>
                <th className="w-[17%] border border-black px-1.5 py-1 text-left">Ruangan</th>
                <th className="border border-black px-1.5 py-1 text-left">Uraian kegiatan</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const list = items.filter((x) => x.tanggal === d);
                if (list.length === 0)
                  return (
                    <tr key={d} className="break-inside-avoid">
                      <td className="border border-black px-1.5 py-1 align-top">{hari(d)}, {tanggalPendek(d)}</td>
                      <td className="border border-black px-1.5 py-1 align-top">–</td>
                      <td className="border border-black px-1.5 py-1 align-top">–</td>
                      <td className="border border-black px-1.5 py-1 align-top italic text-neutral-500">Tidak ada catatan</td>
                    </tr>
                  );
                return list.map((x, i) => (
                  <tr key={x.id} className="break-inside-avoid">
                    {i === 0 && (
                      <td rowSpan={list.length} className="border border-black px-1.5 py-1 align-top">{hari(d)}, {tanggalPendek(d)}</td>
                    )}
                    <td className="border border-black px-1.5 py-1 align-top whitespace-nowrap">
                      {x.jam_mulai || x.jam_selesai ? `${x.jam_mulai}–${x.jam_selesai}` : "–"}
                    </td>
                    <td className="border border-black px-1.5 py-1 align-top break-words">{x.ruangan || "–"}</td>
                    <td className="border border-black px-1.5 py-1 align-top whitespace-pre-wrap">
                      {x.kategori && <span className="font-semibold">[{x.kategori}] </span>}
                      {x.uraian}
                      {x.fotos.length > 0 && <span className="text-neutral-500"> (foto: {x.fotos.length})</span>}
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>

          <div className="mt-6 flex justify-end break-inside-avoid">
            <div className="w-56 text-center text-[9pt]">
              <div>Mengetahui,</div>
              <div>Pembimbing</div>
              <div className="h-16" />
              <div className="border-t border-black pt-1 font-semibold">{pembimbing?.nama ?? " "}</div>
            </div>
          </div>
        </section>

        {/* Halaman foto: 6 foto per halaman */}
        {halamanFoto.map((page, p) => (
          <section key={p} className="sheet break mx-auto mt-6 bg-white shadow-lg print:mt-0">
            <Kop sub={`Dokumentasi Kegiatan · ${owner.nama}${halamanFoto.length > 1 ? ` (${p + 1}/${halamanFoto.length})` : ""}`} />
            <div className="grid grid-cols-2 gap-[3mm]">
              {page.map((f) => (
                <figure key={f.id} className="break-inside-avoid">
                  <div className="foto-cell overflow-hidden border border-black bg-neutral-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/foto/${f.id}`} alt="" className="size-full object-cover" />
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
      </div>
    </div>
  );
}
