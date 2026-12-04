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
  sampul,
  namaKoran,
  pembimbing,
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
  /** Start with a newspaper front page: nameplate, photo collage, lead story and summaries. */
  sampul?: boolean;
  /** Nameplate on the front page; defaults to the institution name. */
  namaKoran?: string;
  pembimbing?: string;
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


  const dibuka = days.filter((d) => items.some((x) => x.tanggal === d));
  const utamaHari = [...dibuka].sort((a, b) => {
    const skor = (d: string) => items.filter((x) => x.tanggal === d).reduce((n, x) => n + 2 + x.fotos.length, 0);
    return skor(b) - skor(a);
  })[0];
  const utama = utamaHari ? items.filter((x) => x.tanggal === utamaHari) : [];
  // Lead story text: the day's activities in order, up to about 800 characters.
  const leadUtama: { x: KegiatanLengkap; teks: string }[] = [];
  let sisa = 800;
  for (const x of utama) {
    if (sisa < 120) break;
    const t = rapat(x.uraian);
    leadUtama.push({ x, teks: t.length > sisa ? t.slice(0, sisa).replace(/\s+\S*$/, "") + " …" : t });
    sisa -= t.length;
  }
  // Collage: up to 9 photos (one large, eight small), taking one from each activity in turn so every day shows up.
  const kolase: KegiatanLengkap["fotos"] = [];
  for (let r = 0; kolase.length < 9 && items.some((x) => x.fotos.length > r); r++)
    for (const x of items) if (x.fotos[r] && kolase.length < 9) kolase.push(x.fotos[r]);
  const nama = (namaKoran || instansi).toUpperCase();
  const ukuranNama = Math.min(34, Math.round(540 / Math.max(nama.length, 8)));
  const judulBlok = (t: string) => (
    <div className="mb-[1mm] border-b-[1.5px] border-black pb-[0.3mm] text-[6.5pt] font-bold uppercase tracking-[0.15em]" style={sans}>{t}</div>
  );

  const halamanSampul = (
    <section className="sheet koran mx-auto mt-6 bg-white shadow-lg print:mt-0" style={serif}>
      <div className="sampul-isi flex flex-col">
        <header className="text-center">
          <div className="text-[8.5pt] tracking-[0.55em]">JEJAK ANAK MAGANG</div>
          <div className="font-normal leading-[0.95] tracking-[-0.01em]" style={{ fontSize: `${ukuranNama}pt` }}>
            <span style={{ fontSize: "1.35em" }}>{nama.charAt(0)}</span>
            {nama.slice(1, -1)}
            <span style={{ fontSize: "1.35em" }}>{nama.slice(-1)}</span>
          </div>
          <div className="mt-[1mm] h-[2.2mm] border-y-[1.6px] border-black" />
          <div className="flex justify-between py-[0.6mm] text-[7.5pt]">
            <span style={sans} className="text-[6.5pt] uppercase tracking-wider">{ke && ke > 0 ? `Edisi minggu ke-${ke}` : "Edisi mingguan"}</span>
            <span>{tanggalPanjang(days[0] ?? periode.mulai)} – {tanggalPanjang(days[days.length - 1] ?? periode.selesai)}</span>
            <span style={sans} className="text-[6.5pt] uppercase tracking-wider">{periode.judul}</span>
          </div>
        </header>

        {foto && kolase.length > 0 && (
          <div className="kolase mt-[1mm] grid grid-cols-6 grid-rows-2 gap-[0.7mm] overflow-hidden border border-black p-[0.7mm]">
            {kolase.map((f, n) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.id} src={`/api/foto/${f.id}`} alt="" className={`size-full min-h-0 object-cover ${n === 0 ? "col-span-2 row-span-2" : ""}`} data-cetak-foto="" />
            ))}
          </div>
        )}

        <div className="mt-[2mm] grid min-h-0 flex-1 grid-cols-2 gap-[3mm]">
          <div className="flex min-h-0 flex-col gap-[2.5mm]">
            <article className="min-h-0 flex-[3] overflow-hidden">
              {judulBlok("Berita utama")}
              {utamaHari && (
                <>
                  <div className="text-[6.5pt] font-bold uppercase tracking-wider" style={sans}>{hari(utamaHari)}, {tanggalPanjang(utamaHari)}</div>
                  <h2 className="mb-[1mm] text-[15pt] font-bold leading-[1.05]">{judul[utamaHari]?.trim() || judulHari(utama)}</h2>
                  {leadUtama.map(({ x, teks }) => (
                    <p key={x.id} className="mb-[0.8mm] whitespace-pre-line text-[8.5pt] leading-[1.25]">
                      {x.ruangan && <span className="text-[7pt] font-bold uppercase" style={sans}>{x.ruangan.split(",")[0]} — </span>}
                      {teks}
                    </p>
                  ))}
                  <p className="mt-[0.8mm] text-[7pt] italic">Selengkapnya di halaman 2 · {utama.length} kegiatan hari ini.</p>
                </>
              )}
            </article>
            <aside className="min-h-0 flex-[2] overflow-hidden">
              {judulBlok("Catatan pekan ini")}
              <p className="whitespace-pre-line text-[9pt] italic leading-snug">
                {refleksi?.trim() ? <>&ldquo;{refleksi.trim()}&rdquo;</> : "Belum ada catatan untuk pekan ini."}
              </p>
              {refleksi?.trim() && <p className="mt-[0.8mm] text-right text-[7pt]" style={sans}>— {owner.nama}</p>}
            </aside>
          </div>

          <div className="flex min-h-0 flex-col gap-[2.5mm]">
            <div>
              {judulBlok("Peserta")}
              <div className="text-[11pt] font-bold leading-tight">{owner.nama}</div>
              <div className="text-[8pt] leading-snug">
                {owner.sekolah || "–"} · {owner.jurusan || "–"}
                {pembimbing ? <><br />Pembimbing: {pembimbing}</> : null}
              </div>
            </div>
            <div>
              {judulBlok("Sepekan")}
              <div className="grid grid-cols-3 gap-y-[1mm] text-center" style={sans}>
                {stat.map(([a, b]) => (
                  <div key={a}>
                    <div className="text-[12pt] font-bold leading-none" style={serif}>{b}</div>
                    <div className="text-[6pt] uppercase tracking-wide text-neutral-600">{a}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              {judulBlok("Dalam edisi ini")}
              <ol className="text-[8pt] leading-snug">
                {days.map((d) => {
                  const l = items.filter((x) => x.tanggal === d);
                  return (
                    <li key={d} className="mb-[1.2mm] border-b border-dotted border-neutral-400 pb-[1mm]">
                      <div className="text-[6.5pt] font-bold uppercase tracking-wider" style={sans}>{hari(d)}, {tanggalPanjang(d)}</div>
                      {l.length ? (
                        <>
                          <div className="font-bold">{judul[d]?.trim() || judulHari(l)}</div>
                          <div className="text-[7pt] italic text-neutral-700">{l.length} kegiatan · {ruanganHari(l)}</div>
                        </>
                      ) : (
                        <div className="italic text-neutral-500">Tidak ada catatan</div>
                      )}
                    </li>
                  );
                })}
              </ol>
              {ruangan.length > 0 && (
                <p className="text-[7pt] leading-snug" style={sans}><span className="font-bold uppercase">Ruangan: </span>{ruangan.join(", ")}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  if (sampul)
    return (
      <>
        {halamanSampul}
        <section className="sheet break koran mx-auto mt-6 bg-white shadow-lg print:mt-0" style={serif}>
          <div className="flex justify-between border-b-[2px] border-black pb-[0.4mm] text-[6.5pt] uppercase tracking-wider" style={sans}>
            <span className="font-bold tracking-[0.3em]">Jejak Anak Magang</span>
            <span>{owner.nama} · {label}</span>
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

        </section>
      </>
    );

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
