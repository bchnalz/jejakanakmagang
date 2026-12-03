import { notFound, redirect } from "next/navigation";
import { canView, getMe } from "@/lib/auth";
import { find, getSettings } from "@/lib/db";
import { addDays, batasBulan, geserBulan, isBulan, isDate, mondayOf, namaBulan, rentang, tanggalPanjang } from "@/lib/week";
import { rekapPeriode } from "@/lib/absensi/layanan";
import { absensiSiap, bacaPengaturan, instalasiOf } from "@/lib/absensi/store";
import { PrintToolbar } from "@/components/PrintToolbar";
import { CetakStyle, KertasCetak, ukuranDari } from "@/components/LaporanCetak";
import { AbsenCetak } from "@/components/AbsenCetak";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ userId: string; periode: string }>; searchParams: Promise<{ ukuran?: string }> };

/** periode: "YYYY-MM" = one month, "YYYY-MM-DD" = the week (Mon–Sun) holding that date. */
function baca(periode: string) {
  if (isBulan(periode)) {
    const [dari, sampai] = batasBulan(periode);
    return { jenis: "bulan" as const, dari, sampai, label: `${namaBulan(periode)} (${tanggalPanjang(dari)} – ${tanggalPanjang(sampai)})`, prev: geserBulan(periode, -1), next: geserBulan(periode, 1), nav: namaBulan(periode) };
  }
  if (isDate(periode)) {
    const dari = mondayOf(periode);
    return { jenis: "minggu" as const, dari, sampai: addDays(dari, 6), label: rentang(dari, 7), prev: addDays(dari, -7), next: addDays(dari, 7), nav: rentang(dari, 7) };
  }
  return null;
}

export async function generateMetadata({ params }: P) {
  const { userId, periode } = await params;
  const owner = await find("users", (u) => u.id === userId);
  const nama = (owner?.nama ?? "anak-magang").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
  return { title: { absolute: `Absensi_${nama}_${periode}` }, robots: { index: false } };
}

export default async function CetakAbsensi({ params, searchParams }: P) {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  const { userId, periode } = await params;
  const p = baca(periode);
  if (!p || !canView(me.user, userId) || !absensiSiap()) notFound();
  const owner = await find("users", (u) => u.id === userId);
  if (!owner) notFound();
  const sp = await searchParams;
  const ins = instalasiOf(owner);
  if (me.user.id !== owner.id && me.user.peran !== "admin" && instalasiOf(me.user) !== ins) notFound();
  const [settings, peng, [rekap]] = await Promise.all([getSettings(), bacaPengaturan(ins), rekapPeriode(ins, [owner], p.dari, p.sampai)]);
  const ukuran = ukuranDari(sp.ukuran, settings.ukuran_kertas);
  const pembimbing = owner.pembimbing_id ? await find("users", (u) => u.id === owner.pembimbing_id) : undefined;
  const base = `/cetak/absensi/${owner.id}`;
  const sfx = sp.ukuran ? `?ukuran=${ukuran}` : "";
  const nama = owner.nama.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");

  return (
    <div className="min-h-dvh bg-[#dfe7e8] pb-10 print:bg-white print:pb-0">
      <CetakStyle ukuran={ukuran} />
      <PrintToolbar
        ukuran={ukuran}
        basePath={`${base}/${periode}`}
        query={sp.ukuran ? { ukuran } : {}}
        berkas={`Absensi_${nama}_${periode}`}
        nav={{ prev: `${base}/${p.prev}${sfx}`, next: `${base}/${p.next}${sfx}`, label: p.nav }}
        alt={p.jenis === "bulan" ? { href: `${base}/${mondayOf(p.dari)}${sfx}`, label: "Mingguan" } : { href: `${base}/${p.dari.slice(0, 7)}${sfx}`, label: "Bulanan" }}
      />
      <KertasCetak>
        <AbsenCetak
          owner={owner}
          pembimbing={pembimbing?.nama ?? ""}
          instansi={settings.nama_instansi}
          judul={p.jenis === "bulan" ? "Daftar Hadir Bulanan" : "Daftar Hadir Mingguan"}
          label={p.label}
          hari={rekap.hari}
          jumlah={rekap.jumlah}
          namaShift={Object.fromEntries(peng.shift.map((s) => [s.kode, s.nama]))}
        />
      </KertasCetak>
    </div>
  );
}
