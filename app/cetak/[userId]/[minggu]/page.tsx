import { notFound, redirect } from "next/navigation";
import { canView, getMe } from "@/lib/auth";
import { find, getSettings } from "@/lib/db";
import { hariPeriode, jumlahHariKerja, kegiatanPeriode, labelPeriode, namaBerkas, periodeMinggu } from "@/lib/laporan";
import { addDays, isDate, mingguKe } from "@/lib/week";
import { PrintToolbar } from "@/components/PrintToolbar";
import { CetakStyle, KertasCetak, LaporanCetak, ukuranDari } from "@/components/LaporanCetak";
import { LaporanKoran } from "@/components/LaporanKoran";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ userId: string; minggu: string }>; searchParams: Promise<{ ukuran?: string; foto?: string; gaya?: string }> };

export async function generateMetadata({ params }: P) {
  const { userId, minggu } = await params;
  const owner = isDate(minggu) ? await find("users", (u) => u.id === userId) : undefined;
  return { title: { absolute: owner ? namaBerkas(periodeMinggu(minggu), owner.nama) : "Cetak laporan" }, robots: { index: false } };
}

export default async function CetakMingguan({ params, searchParams }: P) {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  const { userId, minggu } = await params;
  if (!isDate(minggu) || !canView(me.user, userId)) notFound();
  const owner = await find("users", (u) => u.id === userId);
  if (!owner) notFound();

  const sp = await searchParams;
  const [settings, n] = await Promise.all([getSettings(), jumlahHariKerja()]);
  const ukuran = ukuranDari(sp.ukuran, settings.ukuran_kertas);
  const foto = sp.foto !== "0";
  const p = periodeMinggu(minggu);
  const items = (await kegiatanPeriode([owner.id], p)).get(owner.id) ?? [];
  const days = hariPeriode(p, items, n);
  const pembimbing = owner.pembimbing_id ? await find("users", (u) => u.id === owner.pembimbing_id) : undefined;
  const ke = mingguKe(p.mulai, owner.tgl_mulai);
  const base = `/cetak/${owner.id}`;
  const q = { ...(sp.ukuran ? { ukuran: ukuran } : {}), ...(sp.foto ? { foto: sp.foto } : {}) };
  const qs = new URLSearchParams(q).toString();

  return (
    <div className="min-h-dvh bg-[#dfe7e8] pb-10 print:bg-white print:pb-0">
      <CetakStyle ukuran={ukuran} />
      <PrintToolbar
        ukuran={ukuran}
        basePath={`${base}/${p.mulai}`}
        query={q}
        foto={foto}
        berkas={namaBerkas(p, owner.nama)}
        nav={{
          prev: `${base}/${addDays(p.mulai, -7)}${qs ? `?${qs}` : ""}`,
          next: `${base}/${addDays(p.mulai, 7)}${qs ? `?${qs}` : ""}`,
          label: ke && ke > 0 ? `Minggu ke-${ke}` : "Minggu",
        }}
        alt={{ href: `${base}/bulan/${p.mulai.slice(0, 7)}${qs ? `?${qs}` : ""}`, label: "Laporan bulanan" }}
      />
      <KertasCetak>
        {sp.gaya?.startsWith("koran") ? (
          <LaporanKoran owner={owner} instansi={settings.nama_instansi} periode={p} label={labelPeriode(p, days)} days={days} items={items} foto={foto} varian={sp.gaya === "koran2" ? 2 : 1} />
        ) : (
        <LaporanCetak
          owner={owner}
          pembimbing={pembimbing?.nama ?? ""}
          instansi={settings.nama_instansi}
          periode={p}
          label={labelPeriode(p, days)}
          days={days}
          items={items}
          foto={foto}
        />
        )}
      </KertasCetak>
    </div>
  );
}
