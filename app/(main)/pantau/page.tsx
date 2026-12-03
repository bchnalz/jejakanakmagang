import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { all, cari, getSettings } from "@/lib/db";
import { rekapMinggu } from "@/lib/pengingat";
import { daftarMagang, hariMinggu } from "@/lib/data";
import { addDays, hari, mondayOf, rentang, tanggalPendek, today } from "@/lib/week";
import { angkatanOf } from "@/lib/laporan";
import { EksporAngkatan } from "@/components/EksporAngkatan";

export const metadata = { title: "Pantau" };

export default async function Pantau({ searchParams }: { searchParams: Promise<{ semua?: string }> }) {
  const me = await requireActive(["pembimbing", "admin"]);
  const { semua } = await searchParams;
  const now = today();
  const monday = mondayOf(now);
  const [magang, kegiatan, users, days, settings] = await Promise.all([daftarMagang(), cari("kegiatan", { tanggal: { dari: addDays(monday, -7), sampai: addDays(monday, 6) } }), all("users"), hariMinggu(monday, []), getSettings()]);
  const punyaBimbingan = magang.some((m) => m.pembimbing_id === me.id);
  const tampilSemua = semua === "1" || !punyaBimbingan;
  const list = tampilSemua ? magang : magang.filter((m) => m.pembimbing_id === me.id);
  const nama = Object.fromEntries(users.map((u) => [u.id, u.nama]));
  const weekEnd = addDays(monday, 6);

  const rows = list.map((m) => {
    const mine = kegiatan.filter((k) => k.user_id === m.id);
    const week = mine.filter((k) => k.tanggal >= monday && k.tanggal <= weekEnd);
    const perHari = Object.fromEntries(days.map((d) => [d, week.filter((k) => k.tanggal === d).length]));
    return {
      m,
      perHari,
      hariIni: mine.some((k) => k.tanggal === now),
      hariTerisi: new Set(week.map((k) => k.tanggal)).size,
      jumlah: week.length,
    };
  });
  const sudah = rows.filter((r) => r.hariIni).length;
  // Cohorts for the export: every intern ever approved, newest year first.
  const daftarAngkatan = [...new Set(users.filter((u) => u.peran === "magang" && u.status !== "menunggu" && u.status !== "ditolak").map(angkatanOf).filter(Boolean))].sort().reverse();
  // In-app copy of the Monday summary: last week's working days per intern.
  const nHari = settings.hari_kerja === "5" ? 5 : 6;
  const mingguLalu = addDays(monday, -7);
  const rekap = rekapMinggu(list, kegiatan, mingguLalu, nHari);
  const lengkap = rekap.filter((r) => !r.kosong.length).length;

  const Avatar = ({ m, size }: { m: (typeof list)[number]; size: string }) =>
    m.foto_url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={m.foto_url} alt="" className={`${size} shrink-0 rounded-full`} referrerPolicy="no-referrer" />
    ) : (
      <span className={`grid ${size} shrink-0 place-items-center rounded-full bg-mint font-bold text-teal`}>{m.nama[0]}</span>
    );

  return (
    <>
      <div className="lg:mb-6 lg:flex lg:items-end lg:justify-between lg:gap-6">
        <div>
          <h1 className="text-2xl font-extrabold text-teal lg:text-3xl">Pantau anak magang</h1>
          <p className="mb-2 text-sm text-muted">Catatan harian bisa dilihat kapan saja. Tidak perlu verifikasi di app.</p>
          <Link href="/pantau/absensi" className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-salmon px-4 py-2 text-sm font-bold text-ink shadow-sm lg:mb-0">Lihat absensi ›</Link>
        </div>
        {punyaBimbingan && (
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-teal-50 p-1 text-sm font-semibold lg:mb-0 lg:w-80 lg:shrink-0">
            <Link href="/pantau" className={`rounded-full py-2 text-center ${!tampilSemua ? "bg-teal text-white" : "text-teal"}`}>Bimbingan saya</Link>
            <Link href="/pantau?semua=1" className={`rounded-full py-2 text-center ${tampilSemua ? "bg-teal text-white" : "text-teal"}`}>Semua</Link>
          </div>
        )}
      </div>

      {list.length > 0 && (
        <div className="mb-6 hidden grid-cols-3 gap-4 lg:grid">
          <Tile n={String(list.length)} l="anak magang aktif" />
          <Tile n={`${sudah}/${list.length}`} l="sudah isi hari ini" tone={sudah < list.length ? "salmon" : "teal"} />
          <Tile n={String(rows.reduce((n, r) => n + r.jumlah, 0))} l={`kegiatan minggu ini · ${rentang(monday, days.length)}`} />
        </div>
      )}

      {list.length === 0 && <p className="card p-5 text-sm text-muted">Belum ada anak magang aktif.</p>}

      {/* Mobile & tablet: cards */}
      <ul className="space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0 lg:hidden">
        {rows.map(({ m, hariIni, hariTerisi }) => (
          <li key={m.id}>
            <Link href={`/pantau/${m.id}`} className="card flex items-center gap-3 p-4 active:scale-[0.99]">
              <Avatar m={m} size="size-12 text-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{m.nama}</div>
                <div className="truncate text-xs text-muted">
                  {m.sekolah}{m.pembimbing_id && nama[m.pembimbing_id] ? ` · ${nama[m.pembimbing_id]}` : ""}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className={`chip ${hariIni ? "bg-mint text-teal" : "bg-blush text-teal-700"}`}>
                    {hariIni ? "Sudah isi hari ini" : "Belum isi hari ini"}
                  </span>
                  <span className="chip bg-teal-50 text-teal">{hariTerisi} hari minggu ini</span>
                </div>
              </div>
              <span className="text-xl text-muted">›</span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Desktop: weekly overview table */}
      {list.length > 0 && (
        <div className="card hidden overflow-hidden lg:block">
          <table className="w-full text-sm">
            <thead className="bg-teal text-left text-white">
              <tr>
                <th className="px-5 py-3 font-semibold">Anak magang</th>
                <th className="px-3 py-3 font-semibold">Pembimbing</th>
                {days.map((d) => (
                  <th key={d} className={`px-1 py-3 text-center font-semibold ${d === now ? "text-salmon-700" : ""}`}>
                    <div>{hari(d).slice(0, 3)}</div>
                    <div className="text-[10px] font-normal text-mint/80">{tanggalPendek(d).split(" ")[0]}</div>
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-semibold">Hari ini</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-teal/10">
              {rows.map(({ m, perHari, hariIni }) => (
                <tr key={m.id} className="group transition hover:bg-mint-50">
                  <td className="px-5 py-3">
                    <Link href={`/pantau/${m.id}`} className="flex items-center gap-3">
                      <Avatar m={m} size="size-10" />
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-ink group-hover:text-teal">{m.nama}</span>
                        <span className="block truncate text-xs text-muted">{[m.sekolah, m.jurusan].filter(Boolean).join(" · ")}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-muted">{(m.pembimbing_id && nama[m.pembimbing_id]) || "–"}</td>
                  {days.map((d) => {
                    const n = perHari[d];
                    return (
                      <td key={d} className="px-1 py-3 text-center">
                        <span
                          title={`${hari(d)}: ${n} kegiatan`}
                          className={`mx-auto grid size-8 place-items-center rounded-lg text-xs font-bold ${
                            n ? "bg-teal text-white" : d < now ? "bg-blush text-teal-700" : d === now ? "bg-cream text-muted ring-2 ring-salmon/60" : "bg-cream text-muted/50"
                          }`}
                        >
                          {n || (d < now ? "!" : "·")}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-3 py-3 text-center">
                    <span className={`chip ${hariIni ? "bg-mint text-teal" : "bg-blush text-teal-700"}`}>{hariIni ? "Sudah isi" : "Belum isi"}</span>
                  </td>
                  <td className="pr-4 text-right">
                    <Link href={`/pantau/${m.id}`} className="text-xl text-muted group-hover:text-teal" aria-label={`Buka laporan ${m.nama}`}>›</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-teal/10 px-5 py-3 text-xs text-muted">
            Angka = jumlah kegiatan per hari. <span className="font-semibold text-teal-700">!</span> = hari kerja yang sudah lewat tapi belum diisi.
          </p>
        </div>
      )}

      {rekap.length > 0 && (
        <section id="ringkasan" className="card mt-4 scroll-mt-24 p-5 lg:mt-6 lg:scroll-mt-10 lg:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-bold text-teal">Ringkasan minggu lalu</h2>
            <span className="text-xs text-muted">{rentang(mingguLalu, nHari)}</span>
          </div>
          <p className="mt-1 text-sm text-muted">
            <b className="text-teal">{lengkap} dari {rekap.length}</b> anak magang mengisi semua hari kerja.
          </p>
          {lengkap < rekap.length && (
            <ul className="mt-3 divide-y divide-teal/10">
              {rekap.filter((r) => r.kosong.length).map((r) => (
                <li key={r.m.id}>
                  <Link href={`/pantau/${r.m.id}?minggu=${mingguLalu}`} className="flex items-center gap-3 py-2.5 hover:text-teal">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.m.nama}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {r.kosong.map((d) => (
                          <span key={d} className="chip bg-blush text-teal-700">{hari(d).slice(0, 3)} {tanggalPendek(d).split(" ")[0]}</span>
                        ))}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-salmon-600">{r.terisi}/{r.hari.length}</span>
                    <span className="text-xl text-muted">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <EksporAngkatan angkatan={daftarAngkatan} punyaBimbingan={punyaBimbingan} minggu={now} bulan={now.slice(0, 7)} />
    </>
  );
}

function Tile({ n, l, tone = "teal" }: { n: string; l: string; tone?: "teal" | "salmon" }) {
  return (
    <div className="card p-5">
      <div className={`text-3xl font-extrabold ${tone === "salmon" ? "text-salmon-600" : "text-teal"}`}>{n}</div>
      <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">{l}</div>
    </div>
  );
}
