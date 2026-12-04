import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaff, requireActive } from "@/lib/auth";
import { all } from "@/lib/db";
import { addDays, batasBulan, geserBulan, isBulan, mondayOf, namaBulan, today } from "@/lib/week";
import { dataKartuAbsen, rekapPeriode } from "@/lib/absensi/layanan";
import { absensiSiap, bacaPengaturan, daftarPengajuan, instalasiOf, logUser, shiftUser } from "@/lib/absensi/store";
import { jamWib, shiftMilik, tanggalWib } from "@/lib/absensi/jadwal";
import { Ringkasan, RincianPengajuan, TabelHari } from "@/components/AbsenTabel";
import { FormPengajuan, PilihShift, PutuskanPengajuan } from "@/components/AbsenPengajuan";
import { AbsenGeser } from "@/components/AbsenGeser";
import { AbsenMinggu } from "@/components/AbsenMinggu";

export const metadata = { title: "Absensi" };

const LABEL_AKSI: Record<string, string> = {
  masuk: "Absen masuk", pulang: "Absen pulang", ajukan_koreksi: "Mengajukan koreksi", ajukan_izin: "Mengajukan izin",
  ajukan_sakit: "Mengajukan sakit", setujui: "Menyetujui pengajuan", tolak: "Menolak pengajuan",
  terapkan_koreksi: "Koreksi diterapkan", terapkan_izin: "Izin diterapkan", terapkan_sakit: "Sakit diterapkan", ubah_shift: "Shift diubah",
};

export default async function Absensi({ searchParams }: { searchParams: Promise<{ u?: string; bulan?: string; ajukan?: string; tanggal?: string }> }) {
  const me = await requireActive();
  const sp = await searchParams;
  const staff = isStaff(me);
  const users = await all("users");
  const owner = staff && sp.u ? users.find((u) => u.id === sp.u && u.peran === "magang") : me.peran === "magang" ? me : undefined;
  if (!owner) notFound();
  // Mentors see interns of their own installation; admins see all.
  if (staff && me.peran !== "admin" && instalasiOf(me) !== instalasiOf(owner)) notFound();
  const ins = instalasiOf(owner);
  if (!absensiSiap()) {
    return <p className="card p-5 text-sm text-muted">Absensi belum diaktifkan. Admin perlu menyambungkan database di halaman Admin.</p>;
  }
  const hariIni = today();
  const bulan = isBulan(sp.bulan) ? sp.bulan : hariIni.slice(0, 7);
  const [dari, sampai] = batasBulan(bulan);
  // An intern's own page starts with today's card and this week's dots.
  const sendiri = owner.id === me.id;
  const senin = mondayOf(hariIni);
  const [[rekap], peng, pengajuan, log, kartu, minggu, kodeShift] = await Promise.all([
    rekapPeriode(ins, [owner], dari, sampai),
    bacaPengaturan(ins),
    daftarPengajuan(ins, { userIds: [owner.id], limit: 30 }),
    staff ? logUser(ins, owner.id, 40) : Promise.resolve([]),
    sendiri ? dataKartuAbsen(me) : Promise.resolve(null),
    sendiri ? rekapPeriode(ins, [owner], senin, addDays(senin, 6)).then(([r]) => r) : Promise.resolve(null),
    shiftUser(ins, owner.id),
  ]);
  const milik = shiftMilik(peng.shift, kodeShift);
  const namaShift = Object.fromEntries(peng.shift.map((s) => [s.kode, s.nama]));
  const shifts = peng.shift.filter((s) => s.aktif).map(({ kode, nama, masuk, pulang, hari }) => ({ kode, nama, masuk, pulang, hari }));
  const nama = Object.fromEntries(users.map((u) => [u.id, u.nama]));
  const base = `/absensi?${staff ? `u=${owner.id}&` : ""}bulan=`;
  const menunggu = pengajuan.filter((p) => p.status === "menunggu");
  const selesai = pengajuan.filter((p) => p.status !== "menunggu");

  return (
    <>
      <div className="mb-4 flex items-center gap-3 lg:mb-6">
        {staff && <Link href="/pantau/absensi" className="grid size-9 place-items-center rounded-full bg-white text-teal shadow lg:size-10" aria-label="Kembali">‹</Link>}
        <div>
          <h1 className="text-xl font-extrabold text-teal lg:text-3xl">Absensi{staff ? ` · ${owner.nama}` : ""}</h1>
          <p className="text-xs text-muted lg:text-sm">Masuk dan pulang dicatat dari lokasi di area RS.</p>
        </div>
      </div>

      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0">
        <div>
        {kartu && minggu && (
          <>
            <AbsenGeser pemilik={me.id} {...kartu} />
            <AbsenMinggu hari={minggu.hari} hariIni={hariIni} namaShift={namaShift} />
          </>
        )}
        <section className="card p-4 lg:p-6" id="riwayat">
          {sendiri && <h2 className="mb-2 font-bold text-teal">Rekap bulanan</h2>}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-full bg-teal-50 p-0.5">
              <Link href={base + geserBulan(bulan, -1)} replace className="grid h-8 w-9 place-items-center rounded-full text-teal" aria-label="Bulan sebelumnya">‹</Link>
              <span className="px-1 text-sm font-bold text-teal">{namaBulan(bulan)}</span>
              <Link href={base + geserBulan(bulan, 1)} replace className="grid h-8 w-9 place-items-center rounded-full text-teal" aria-label="Bulan berikutnya">›</Link>
            </div>
            <Link href={`/cetak/absensi/${owner.id}/${bulan}`} className="btn-ghost py-2 text-sm">Cetak / PDF</Link>
          </div>
          <Ringkasan j={rekap.jumlah} />
          <div className="mt-4">
            <TabelHari hari={rekap.hari} namaShift={namaShift} />
          </div>
          <p className="mt-2 text-[11px] text-muted">+ = terlambat · − = pulang lebih awal (j = jam, m = menit) · ⏳ = dikirim tertunda karena tidak ada sinyal (jam yang dicatat adalah jam saat digeser).</p>
        </section>
        </div>

        <div className="space-y-4 lg:sticky lg:top-10">
          {staff && milik && (
            <section className="card p-4 lg:p-5">
              <h2 className="mb-1 font-bold text-teal">Shift</h2>
              <p className="mb-2 text-xs text-muted">Hanya shift ini yang tampil di HP {owner.nama.split(" ")[0]}. Terlambat dihitung dari jam masuk shift ini.</p>
              <PilihShift userId={owner.id} shifts={shifts} awal={milik.kode} />
            </section>
          )}
          {menunggu.length > 0 && (
            <section className="card p-4 lg:p-5">
              <h2 className="mb-2 font-bold text-teal">Menunggu keputusan</h2>
              <ul className="space-y-3">
                {menunggu.map((p) => (
                  <li key={p.id} className="rounded-xl bg-mint-50 p-3">
                    <RincianPengajuan p={p} namaShift={namaShift} />
                    {staff && <PutuskanPengajuan id={p.id} />}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card p-4 lg:p-5" id="ajukan">
            <h2 className="mb-1 font-bold text-teal">{staff ? "Koreksi langsung" : "Ajukan koreksi / izin"}</h2>
            <p className="mb-3 text-xs text-muted">
              {staff ? "Langsung diterapkan dan tercatat di log atas nama Anda." : "Pembimbing atau admin akan menyetujui. Semua perubahan tercatat."}
            </p>
            <FormPengajuan shifts={!milik ? shifts : staff ? [...shifts].sort((a, b) => Number(b.kode === milik.kode) - Number(a.kode === milik.kode)) : shifts.filter((x) => x.kode === milik.kode)} userId={staff ? owner.id : undefined} langsung={staff} hariIni={hariIni} awal={{ jenis: sp.ajukan, tanggal: sp.tanggal }} />
          </section>
          {selesai.length > 0 && (
            <section className="card p-4 lg:p-5">
              <h2 className="mb-2 font-bold text-teal">Riwayat pengajuan</h2>
              <ul className="space-y-3">
                {selesai.slice(0, 10).map((p) => (
                  <li key={p.id} className="border-t border-teal-50 pt-3 first:border-0 first:pt-0">
                    <RincianPengajuan p={p} namaShift={namaShift} />
                    <p className="text-[11px] text-muted">oleh {nama[p.diputus_oleh] ?? "–"}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {staff && log.length > 0 && (
            <details className="card p-4 lg:p-5">
              <summary className="cursor-pointer font-bold text-teal">Log perubahan</summary>
              <ul className="mt-2 space-y-1.5 text-xs">
                {log.map((l) => (
                  <li key={l.id}>
                    <span className="text-muted">{l.pada ? tanggalWib(new Date(l.pada)) : ""} {jamWib(l.pada)}</span> · {LABEL_AKSI[l.aksi] ?? l.aksi} · {nama[l.aktor_id] ?? l.aktor_id}
                    {l.alasan && <span className="text-muted"> · {l.alasan}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
