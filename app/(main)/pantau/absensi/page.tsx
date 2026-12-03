import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { all } from "@/lib/db";
import { daftarMagang } from "@/lib/data";
import { addDays, batasBulan, geserBulan, hari, isBulan, isDate, mondayOf, namaBulan, rentang, tanggalPanjang, today } from "@/lib/week";
import { rekapPeriode } from "@/lib/absensi/layanan";
import { absensiSiap, bacaPengaturan, daftarInstalasi, daftarPengajuan, instalasiOf } from "@/lib/absensi/store";
import { jamWib } from "@/lib/absensi/jadwal";
import { menitTeks } from "@/lib/absensi/rekap";
import { ChipStatus, RincianPengajuan, TandaOffline } from "@/components/AbsenTabel";
import { PutuskanPengajuan } from "@/components/AbsenPengajuan";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TabPantau } from "@/components/TabPantau";

export const metadata = { title: "Absensi anak magang" };

type Tampil = "hari" | "minggu" | "bulan";

export default async function PantauAbsensi({ searchParams }: { searchParams: Promise<{ tampil?: string; tanggal?: string; bulan?: string; semua?: string; instalasi?: string }> }) {
  const me = await requireActive(["pembimbing", "admin"]);
  const sp = await searchParams;
  if (!absensiSiap()) {
    return (
      <>
        <TabPantau aktif="absensi" />
        <p className="card p-5 text-sm text-muted">Absensi belum diaktifkan. {me.peran === "admin" ? "Sambungkan database di halaman Admin." : "Admin perlu menyambungkan database."}</p>
      </>
    );
  }
  const tampil: Tampil = sp.tampil === "minggu" || sp.tampil === "bulan" ? sp.tampil : "hari";
  const hariIni = today();
  const tanggal = isDate(sp.tanggal) ? sp.tanggal : hariIni;
  const bulan = isBulan(sp.bulan) ? sp.bulan : hariIni.slice(0, 7);
  const [dari, sampai] =
    tampil === "hari" ? [tanggal, tanggal] : tampil === "minggu" ? [mondayOf(tanggal), addDays(mondayOf(tanggal), 6)] : batasBulan(bulan);

  // Mentors see their own installation; an admin can switch between installations.
  const daftarIns = me.peran === "admin" ? await daftarInstalasi() : [];
  const ins = me.peran === "admin" && sp.instalasi && daftarIns.some((i) => i.kode === sp.instalasi) ? sp.instalasi : instalasiOf(me);
  const [semuaMagang, users, peng] = await Promise.all([daftarMagang(), all("users"), bacaPengaturan(ins)]);
  const magang = semuaMagang.filter((m) => instalasiOf(m) === ins);
  const punyaBimbingan = magang.some((m) => m.pembimbing_id === me.id);
  const semua = sp.semua === "1" || !punyaBimbingan;
  const list = semua ? magang : magang.filter((m) => m.pembimbing_id === me.id);
  const [rekap, menunggu] = await Promise.all([
    rekapPeriode(ins, list, dari, sampai),
    daftarPengajuan(ins, { userIds: list.map((m) => m.id), status: "menunggu" }),
  ]);
  const nama = Object.fromEntries(users.map((u) => [u.id, u.nama]));
  const namaShift = Object.fromEntries(peng.shift.map((s) => [s.kode, s.nama]));

  const q = (p: Record<string, string>) => {
    const o = new URLSearchParams({ tampil, ...(sp.tanggal ? { tanggal } : {}), ...(sp.bulan ? { bulan } : {}), ...(semua && punyaBimbingan ? { semua: "1" } : {}), ...(sp.instalasi ? { instalasi: ins } : {}), ...p });
    for (const [k, v] of [...o.entries()]) if (!v) o.delete(k);
    return `/pantau/absensi?${o.toString()}`;
  };
  const nav =
    tampil === "hari"
      ? { prev: q({ tanggal: addDays(tanggal, -1) }), next: q({ tanggal: addDays(tanggal, 1) }), label: `${hari(tanggal)}, ${tanggalPanjang(tanggal)}` }
      : tampil === "minggu"
        ? { prev: q({ tanggal: addDays(dari, -7) }), next: q({ tanggal: addDays(dari, 7) }), label: rentang(dari, 7) }
        : { prev: q({ bulan: geserBulan(bulan, -1) }), next: q({ bulan: geserBulan(bulan, 1) }), label: namaBulan(bulan) };
  const cetak = `/cetak/absensi/rekap?dari=${dari}&sampai=${sampai}&instalasi=${ins}${semua ? "" : "&bimbingan=1"}`;

  // Today's tiles.
  const hariStatus = rekap.map((r) => r.hari[0]?.status);
  const n = (f: (s: string | undefined) => boolean) => hariStatus.filter(f).length;

  return (
    <>
      <LiveRefresh everyMs={60000} onResume={false} />
      <TabPantau aktif="absensi" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-1 rounded-full bg-teal-50 p-1 text-sm font-semibold">
          {(["hari", "minggu", "bulan"] as const).map((t) => (
            <Link key={t} href={q({ tampil: t })} replace className={`rounded-full px-4 py-1.5 text-center ${tampil === t ? "bg-teal text-white" : "text-teal"}`}>
              {t === "hari" ? "Harian" : t === "minggu" ? "Mingguan" : "Bulanan"}
            </Link>
          ))}
        </div>
        {punyaBimbingan && (
          <div className="grid grid-cols-2 gap-1 rounded-full bg-teal-50 p-1 text-xs font-semibold">
            <Link href={q({ semua: "" })} replace className={`rounded-full px-3 py-1.5 ${!semua ? "bg-teal text-white" : "text-teal"}`}>Bimbingan saya</Link>
            <Link href={q({ semua: "1" })} replace className={`rounded-full px-3 py-1.5 ${semua ? "bg-teal text-white" : "text-teal"}`}>Semua</Link>
          </div>
        )}
      </div>

      {daftarIns.length > 1 && (
        <nav className="mb-3 flex flex-wrap gap-1.5" aria-label="Instalasi">
          {daftarIns.map((i) => (
            <Link key={i.kode} href={q({ instalasi: i.kode, semua: "1" })} replace className={`chip px-3 py-1.5 text-xs ${i.kode === ins ? "bg-teal text-white" : "bg-white text-teal"}`}>{i.nama}</Link>
          ))}
        </nav>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-full bg-white p-0.5 shadow-sm">
          <Link href={nav.prev} replace className="grid h-8 w-9 place-items-center rounded-full text-teal" aria-label="Sebelumnya">‹</Link>
          <span className="px-1 text-sm font-bold text-teal">{nav.label}</span>
          <Link href={nav.next} replace className="grid h-8 w-9 place-items-center rounded-full text-teal" aria-label="Berikutnya">›</Link>
        </div>
        <Link href={cetak} className="btn-ghost py-2 text-sm">Cetak rekap (B5)</Link>
      </div>

      {menunggu.length > 0 && (
        <section className="card mb-4 p-4 lg:p-5">
          <h2 className="mb-2 flex items-center gap-2 font-bold text-teal">Pengajuan menunggu <span className="chip bg-salmon text-ink">{menunggu.length}</span></h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {menunggu.map((p) => (
              <li key={p.id} className="rounded-xl bg-mint-50 p-3">
                <RincianPengajuan p={p} nama={nama[p.user_id]} namaShift={namaShift} />
                <PutuskanPengajuan id={p.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {list.length === 0 && <p className="card p-5 text-sm text-muted">Belum ada anak magang aktif.</p>}

      {tampil === "hari" && list.length > 0 && (
        <>
          <div className="mb-4 grid grid-cols-4 gap-2">
            {[
              ["Hadir", n((s) => s === "hadir" || s === "terlambat" || s === "berlangsung" || s === "tanpa_pulang")],
              ["Terlambat", rekap.filter((r) => (r.hari[0]?.row?.terlambat_menit ?? 0) > 0).length],
              ["Izin/sakit", n((s) => s === "izin" || s === "sakit")],
              ["Belum/alpa", n((s) => s === "belum" || s === "alpa")],
            ].map(([l, v]) => (
              <div key={l} className="card p-3 text-center">
                <div className="text-2xl font-extrabold text-teal">{v}</div>
                <div className="text-[11px] font-semibold text-muted">{l}</div>
              </div>
            ))}
          </div>
          <ul className="card divide-y divide-teal/10">
            {rekap.map(({ user: m, hari: [h] }) => (
              <li key={m.id}>
                <Link href={`/absensi?u=${m.id}&bulan=${tanggal.slice(0, 7)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-mint-50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{m.nama}</span>
                    <span className="block text-xs text-muted">
                      {h?.row?.shift ? `${namaShift[h.row.shift] ?? h.row.shift} · ` : ""}
                      {h?.row?.masuk_pada ? <>masuk {jamWib(h.row.masuk_pada)}<TandaOffline r={h.row} jenis="masuk" /></> : "belum masuk"}
                      {h?.row?.pulang_pada ? <> · pulang {jamWib(h.row.pulang_pada)}<TandaOffline r={h.row} jenis="pulang" /></> : ""}
                      {h?.row && h.row.terlambat_menit > 0 && <span className="text-salmon-700"> · terlambat {menitTeks(h.row.terlambat_menit)}</span>}
                    </span>
                  </span>
                  {h && <ChipStatus s={h.status} />}
                  <span className="text-xl text-muted">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {tampil !== "hari" && list.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-teal text-left text-white">
              <tr>
                <th className="px-4 py-3 font-semibold">Anak magang</th>
                {["Hadir", "Terlambat", "Izin", "Sakit", "Alpa", "Tanpa pulang"].map((h) => (
                  <th key={h} className="px-2 py-3 text-center font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-teal/10">
              {rekap.map(({ user: m, jumlah: j }) => (
                <tr key={m.id} className="hover:bg-mint-50">
                  <td className="px-4 py-2.5">
                    <Link href={`/absensi?u=${m.id}&bulan=${(tampil === "bulan" ? bulan : dari).slice(0, 7)}`} className="font-semibold hover:text-teal">{m.nama}</Link>
                    <div className="text-xs text-muted">{(m.pembimbing_id && nama[m.pembimbing_id]) || ""}</div>
                  </td>
                  <td className="px-2 text-center font-bold text-teal">{j.hadir}</td>
                  <td className="px-2 text-center">{j.terlambat}{j.menitTerlambat > 0 && <div className="text-[11px] text-salmon-700">{menitTeks(j.menitTerlambat)}</div>}</td>
                  <td className="px-2 text-center">{j.izin}</td>
                  <td className="px-2 text-center">{j.sakit}</td>
                  <td className={`px-2 text-center ${j.alpa ? "font-bold text-salmon-700" : ""}`}>{j.alpa}</td>
                  <td className={`px-2 text-center ${j.tanpaPulang ? "font-bold text-salmon-700" : ""}`}>{j.tanpaPulang}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-teal/10 px-4 py-3 text-xs text-muted">Alpa = hari kerja tanpa absen, izin, atau sakit. Hari kerja mengikuti pengaturan Admin.</p>
        </div>
      )}
    </>
  );
}
