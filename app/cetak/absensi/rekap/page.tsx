import { notFound, redirect } from "next/navigation";
import { getMe, isStaff } from "@/lib/auth";
import { all, getSettings } from "@/lib/db";
import { daftarMagang } from "@/lib/data";
import { isDate, tanggalPanjang } from "@/lib/week";
import { rekapPeriode } from "@/lib/absensi/layanan";
import { absensiSiap, instalasiOf } from "@/lib/absensi/store";
import { PrintToolbar } from "@/components/PrintToolbar";
import { CetakStyle, KertasCetak, ukuranDari } from "@/components/LaporanCetak";
import { RekapCetak } from "@/components/AbsenCetak";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Rekap-Absensi" }, robots: { index: false } };

export default async function CetakRekapAbsensi({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string; bimbingan?: string; ukuran?: string; instalasi?: string }> }) {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  if (!isStaff(me.user) || !absensiSiap()) notFound();
  const sp = await searchParams;
  if (!isDate(sp.dari) || !isDate(sp.sampai) || sp.sampai < sp.dari) notFound();
  const [settings, magang, users] = await Promise.all([getSettings(), daftarMagang(), all("users")]);
  const list = sp.bimbingan === "1" ? magang.filter((m) => m.pembimbing_id === me.user!.id) : magang;
  const ins = me.user.peran === "admin" && sp.instalasi ? sp.instalasi : instalasiOf(me.user);
  const rekap = await rekapPeriode(ins, list, sp.dari, sp.sampai);
  const ukuran = ukuranDari(sp.ukuran, settings.ukuran_kertas);
  const q = { dari: sp.dari, sampai: sp.sampai, instalasi: ins, ...(sp.bimbingan ? { bimbingan: sp.bimbingan } : {}) };
  return (
    <div className="min-h-dvh bg-[#dfe7e8] pb-10 print:bg-white print:pb-0">
      <CetakStyle ukuran={ukuran} />
      <PrintToolbar ukuran={ukuran} basePath="/cetak/absensi/rekap" query={{ ...q, ...(sp.ukuran ? { ukuran } : {}) }} berkas={`Rekap-Absensi_${sp.dari}_${sp.sampai}`} />
      <KertasCetak>
        <RekapCetak
          instansi={settings.nama_instansi}
          label={sp.dari === sp.sampai ? tanggalPanjang(sp.dari) : `${tanggalPanjang(sp.dari)} – ${tanggalPanjang(sp.sampai)}`}
          rows={rekap}
          nama={Object.fromEntries(users.map((u) => [u.id, u.nama]))}
        />
      </KertasCetak>
    </div>
  );
}
