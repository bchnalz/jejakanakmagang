import { redirect } from "next/navigation";
import { getMe, isStaff } from "@/lib/auth";
import { all, getSettings, type User } from "@/lib/db";
import { angkatanOf, hariPeriode, jumlahHariKerja, kegiatanPeriode, labelPeriode, periodeBulan, periodeMinggu, type Periode } from "@/lib/laporan";
import { addDays, geserBulan, isBulan, isDate, namaBulan, today } from "@/lib/week";
import { PrintToolbar } from "@/components/PrintToolbar";
import { CetakStyle, KertasCetak, Kop, LaporanCetak, ukuranDari } from "@/components/LaporanCetak";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Laporan angkatan" }, robots: { index: false } };

type SP = { angkatan?: string; periode?: string; tanggal?: string; bulan?: string; bimbingan?: string; foto?: string; ukuran?: string };

/** Interns whose internship overlaps the period, or who wrote something in it. */
function aktifDalam(u: User, p: Periode, ada: Set<string>) {
  if (ada.has(u.id)) return true;
  if (u.tgl_mulai && u.tgl_mulai > p.selesai) return false;
  if (u.tgl_selesai && u.tgl_selesai < p.mulai) return false;
  return true;
}

/**
 * Mentors and admins: every intern of a cohort in one printable document (one PDF),
 * each intern starting on a new page, after a summary page.
 */
export default async function CetakAngkatan({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  if (!isStaff(me.user)) redirect("/beranda");
  const sp = await searchParams;
  const bulanan = sp.periode === "bulan";
  const p = bulanan
    ? periodeBulan(isBulan(sp.bulan) ? sp.bulan : today().slice(0, 7))
    : periodeMinggu(isDate(sp.tanggal) ? sp.tanggal : today());
  const angkatan = /^\d{4}$/.test(sp.angkatan ?? "") ? sp.angkatan! : "";
  const bimbingan = sp.bimbingan === "1";
  const foto = sp.foto === "1";

  const [users, settings, n, kegiatan] = await Promise.all([all("users"), getSettings(), jumlahHariKerja(), all("kegiatan")]);
  const ada = new Set(kegiatan.filter((k) => k.tanggal >= p.mulai && k.tanggal <= p.selesai).map((k) => k.user_id));
  const magang = users
    .filter((u) => u.peran === "magang" && u.status !== "menunggu" && u.status !== "ditolak")
    .filter((u) => !angkatan || angkatanOf(u) === angkatan)
    .filter((u) => !bimbingan || u.pembimbing_id === me.user!.id)
    .filter((u) => aktifDalam(u, p, ada))
    .sort((a, b) => a.nama.localeCompare(b.nama));
  const data = await kegiatanPeriode(magang.map((m) => m.id), p);
  const nama = new Map(users.map((u) => [u.id, u.nama]));
  const ukuran = ukuranDari(sp.ukuran, settings.ukuran_kertas);

  const q: Record<string, string> = {
    ...(angkatan ? { angkatan } : {}),
    periode: p.jenis,
    ...(bulanan ? { bulan: p.kunci } : { tanggal: p.mulai }),
    ...(bimbingan ? { bimbingan: "1" } : {}),
    ...(sp.foto ? { foto: sp.foto } : {}),
    ...(sp.ukuran ? { ukuran } : {}),
  };
  const link = (patch: Record<string, string>) => `/cetak/angkatan?${new URLSearchParams({ ...q, ...patch })}`;
  const judul = `Rekap ${angkatan ? `Angkatan ${angkatan}` : "Semua Anak Magang"}`;
  const ringkas = magang.map((m) => {
    const items = data.get(m.id) ?? [];
    const days = hariPeriode(p, items, n, bulanan ? m : undefined);
    return { m, items, days, terisi: new Set(items.map((k) => k.tanggal)).size, foto: items.reduce((s, k) => s + k.fotos.length, 0) };
  });
  const berkas = `${judul.replace(/\s+/g, "-")}_${p.jenis === "bulan" ? "Bulanan" : "Mingguan"}_${p.kunci}`;

  return (
    <div className="min-h-dvh bg-[#dfe7e8] pb-10 print:bg-white print:pb-0">
      <CetakStyle ukuran={ukuran} />
      <PrintToolbar
        ukuran={ukuran}
        basePath="/cetak/angkatan"
        query={q}
        foto={foto}
        berkas={berkas}
        nav={
          bulanan
            ? { prev: link({ bulan: geserBulan(p.kunci, -1) }), next: link({ bulan: geserBulan(p.kunci, 1) }), label: namaBulan(p.kunci) }
            : { prev: link({ tanggal: addDays(p.mulai, -7) }), next: link({ tanggal: addDays(p.mulai, 7) }), label: `Minggu ${p.mulai.slice(8)}/${p.mulai.slice(5, 7)}` }
        }
      />
      <KertasCetak>
        <section className="sheet mx-auto mt-6 bg-white shadow-lg print:mt-0">
          <Kop instansi={settings.nama_instansi} sub={judul} />
          <p className="mb-3 text-[9pt]">
            {p.judul} · {labelPeriode(p, ringkas[0]?.days ?? [])}
            {bimbingan ? ` · Bimbingan ${me.user.nama}` : ""}
          </p>
          {ringkas.length ? (
            <table className="w-full border-collapse text-[9pt]">
              <thead>
                <tr className="bg-[#eef3f3]">
                  <th className="w-8 border border-black px-1.5 py-1 text-left">No</th>
                  <th className="border border-black px-1.5 py-1 text-left">Nama / Sekolah</th>
                  <th className="border border-black px-1.5 py-1 text-left">Pembimbing</th>
                  <th className="w-[13%] border border-black px-1.5 py-1 text-center">Hari terisi</th>
                  <th className="w-[12%] border border-black px-1.5 py-1 text-center">Kegiatan</th>
                  <th className="w-[10%] border border-black px-1.5 py-1 text-center">Foto</th>
                </tr>
              </thead>
              <tbody>
                {ringkas.map((r, i) => (
                  <tr key={r.m.id} className="break-inside-avoid">
                    <td className="border border-black px-1.5 py-1 align-top">{i + 1}</td>
                    <td className="border border-black px-1.5 py-1 align-top">
                      <span className="font-semibold">{r.m.nama}</span>
                      {r.m.sekolah && <span className="block text-[8pt] text-neutral-600">{r.m.sekolah}</span>}
                    </td>
                    <td className="border border-black px-1.5 py-1 align-top">{nama.get(r.m.pembimbing_id) ?? "–"}</td>
                    <td className="border border-black px-1.5 py-1 text-center align-top">{r.terisi}/{r.days.length}</td>
                    <td className="border border-black px-1.5 py-1 text-center align-top">{r.items.length}</td>
                    <td className="border border-black px-1.5 py-1 text-center align-top">{r.foto}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="italic text-neutral-500">Tidak ada anak magang di angkatan ini pada periode tersebut.</p>
          )}
          <p className="mt-2 text-[8.5pt] text-neutral-600">
            {ringkas.length} anak magang. Laporan setiap anak dimulai di halaman baru{foto ? ", lengkap dengan foto" : ", tanpa foto"}.
          </p>
        </section>

        {ringkas.map((r) => (
          <LaporanCetak
            key={r.m.id}
            owner={r.m}
            pembimbing={nama.get(r.m.pembimbing_id) ?? ""}
            instansi={settings.nama_instansi}
            periode={p}
            label={labelPeriode(p, r.days)}
            days={r.days}
            items={r.items}
            foto={foto}
            pisahHalaman
          />
        ))}
      </KertasCetak>
    </div>
  );
}
