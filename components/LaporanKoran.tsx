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
  const kata = j.split(/\s+/);
  if (kata.length > 7) j = kata.slice(0, 7).join(" ") + "…";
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
  judul = {},
  absen,
  refleksi,
  duaKolom,
}: {
  owner: User;
  instansi: string;
  periode: Periode;
  label: string;
  days: string[];
  items: KegiatanLengkap[];
  foto: boolean;
  /** Headlines the intern wrote per day; empty days fall back to a short automatic one. */
  judul?: Record<string, string>;
  /** Attendance summary for the week, when attendance is in use. */
  absen?: { hadir: number; hariKerja: number; terlambat: number } | null;
  /** The intern's closing note for the week. */
  refleksi?: string;
  /** Set each day's activities in two columns, photos under the text. */
  duaKolom?: boolean;
}) {
  const ke = mingguKe(periode.mulai, owner.tgl_mulai);
  const terisi = new Set(items.map((k) => k.tanggal)).size;
  const jumlahFoto = items.reduce((n, k) => n + k.fotos.length, 0);
  const kosong = days.filter((d) => !items.some((x) => x.tanggal === d));
  const serif = { fontFamily: "Georgia, 'Times New Roman', serif" };
  const sans = { fontFamily: "Arial, Helvetica, sans-serif" };
  const ruangan = [...new Set(items.flatMap((x) => x.ruangan.split(/,\s*/)).map((r) => r.trim()).filter(Boolean))];
  const stat: [string, string][] = [
    ...(absen ? [["Hadir", `${absen.hadir}/${absen.hariKerja} hari`] as [string, string], ["Terlambat", `${absen.terlambat}×`] as [string, string]] : [["Hari terisi", `${terisi}/${days.length}`] as [string, string]]),
    ["Kegiatan", String(items.length)],
    ["Foto", String(jumlahFoto)],
    ["Ruangan", String(ruangan.length)],
  ];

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

      <div className="mt-[1.5mm] flex items-stretch border border-black text-[7pt] leading-tight" style={sans}>
        <div className="flex items-center bg-black px-[2mm] text-[7pt] font-bold uppercase tracking-wider text-white">Sepekan</div>
        {stat.map(([a, b]) => (
          <div key={a} className="border-r border-neutral-400 px-[2mm] py-[0.8mm] text-center">
            <div className="text-[10pt] font-bold" style={serif}>{b}</div>
            <div className="uppercase tracking-wide text-neutral-600">{a}</div>
          </div>
        ))}
        <div className="min-w-0 flex-1 px-[2mm] py-[0.8mm]">
          <span className="font-bold uppercase tracking-wide">Ruangan: </span>
          {ruangan.join(", ") || "–"}
        </div>
      </div>

      <div className="mt-[1.5mm] text-[8.3pt] leading-[1.22]">
        {days.map((d) => {
          const list = items.filter((x) => x.tanggal === d);
          if (list.length === 0) return null;
          return (
            <article key={d} className="mb-[2mm]">
              <div className="break-after-avoid border-t-[2px] border-black pt-[0.5mm] text-[6.5pt] font-bold uppercase tracking-wider" style={sans}>
                {hari(d)}, {tanggalPanjang(d)}
              </div>
              <h2 className="mb-[0.8mm] break-after-avoid text-[11pt] font-bold leading-[1.1]">{judul[d]?.trim() || judulHari(list)}</h2>
              <div className={duaKolom ? "koran-2kol" : ""}>
              {list.map((x) => {
                const fs = foto ? x.fotos : [];
                const tempat = [x.ruangan, jamDari(x)].filter(Boolean).join(", ");
                return (
                  <div key={x.id} className={`mb-[1mm] ${fs.length && !duaKolom ? "flex items-start gap-[3mm]" : ""}`}>
                    <p className="min-w-0 flex-1 whitespace-pre-line">
                      {tempat && <span className="text-[7pt] font-bold uppercase" style={sans}>{tempat} — </span>}
                      {x.kategori && <span className="italic">[{x.kategori}] </span>}
                      {rapat(x.uraian)}
                      {!foto && x.fotos.length > 0 && <span className="text-neutral-500"> (foto: {x.fotos.length})</span>}
                    </p>
                    {fs.length > 0 && (
                      <figure className={duaKolom ? "mt-[0.8mm] break-inside-avoid" : "koran-foto shrink-0"}>
                        <div className="koran-foto-grid grid gap-[0.8mm]">
                          {fs.map((f) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={f.id} src={`/api/foto/${f.id}`} alt="" className="foto-koran object-cover" data-cetak-foto="" />
                          ))}
                        </div>
                        <figcaption className="mt-[0.3mm] text-[6.5pt] italic leading-tight text-neutral-700">
                          {fs.map((f) => f.keterangan).filter(Boolean).join("; ") || `Suasana kegiatan${x.ruangan ? ` di ${x.ruangan.split(",")[0]}` : ""}.`}
                        </figcaption>
                      </figure>
                    )}
                  </div>
                );
              })}
              </div>
            </article>
          );
        })}
      </div>

      {refleksi?.trim() && (
        <aside className="mt-[1.5mm] break-inside-avoid border-y-[2px] border-black py-[1mm]">
          <div className="text-[6.5pt] font-bold uppercase tracking-wider" style={sans}>Catatan pekan ini</div>
          <p className="whitespace-pre-line text-[8.5pt] italic leading-snug">{refleksi.trim()}</p>
        </aside>
      )}

      {kosong.length > 0 && (
        <p className="mt-[1mm] text-[6.5pt] text-neutral-600" style={sans}>Tanpa catatan: {kosong.map((d) => `${hari(d)}, ${tanggalPanjang(d)}`).join("; ")}</p>
      )}
    </section>
  );
}
