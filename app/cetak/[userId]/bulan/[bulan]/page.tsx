import { notFound, redirect } from "next/navigation";
import { canView, getMe } from "@/lib/auth";
import { find, getSettings } from "@/lib/db";
import { hariPeriode, jumlahHariKerja, kegiatanPeriode, labelPeriode, namaBerkas, periodeBulan } from "@/lib/laporan";
import { geserBulan, isBulan, namaBulan, today } from "@/lib/week";
import { PrintToolbar } from "@/components/PrintToolbar";
import { CetakStyle, KertasCetak, LaporanCetak, ukuranDari } from "@/components/LaporanCetak";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ userId: string; bulan: string }>; searchParams: Promise<{ ukuran?: string; foto?: string }> };

export async function generateMetadata({ params }: P) {
  const { userId, bulan } = await params;
  const owner = isBulan(bulan) ? await find("users", (u) => u.id === userId) : undefined;
  return { title: { absolute: owner ? namaBerkas(periodeBulan(bulan), owner.nama) : "Cetak laporan" }, robots: { index: false } };
}

export default async function CetakBulanan({ params, searchParams }: P) {
  const me = await getMe();
  if (!me?.user || me.user.status !== "aktif") redirect("/");
  const { userId, bulan } = await params;
  if (!isBulan(bulan) || !canView(me.user, userId)) notFound();
  const owner = await find("users", (u) => u.id === userId);
  if (!owner) notFound();

  const sp = await searchParams;
  const [settings, n] = await Promise.all([getSettings(), jumlahHariKerja()]);
  const ukuran = ukuranDari(sp.ukuran, settings.ukuran_kertas);
  const foto = sp.foto !== "0";
  const p = periodeBulan(bulan);
  const items = (await kegiatanPeriode([owner.id], p)).get(owner.id) ?? [];
  const days = hariPeriode(p, items, n, owner);
  const pembimbing = owner.pembimbing_id ? await find("users", (u) => u.id === owner.pembimbing_id) : undefined;
  const base = `/cetak/${owner.id}`;
  const q = { ...(sp.ukuran ? { ukuran } : {}), ...(sp.foto ? { foto: sp.foto } : {}) };
  const qs = new URLSearchParams(q).toString();
  const sfx = qs ? `?${qs}` : "";
  // Back to the weekly report: the current week if it is in this month, else the month's first Monday-week.
  const minggu = today().startsWith(bulan) ? today() : p.mulai;

  return (
    <div className="min-h-dvh bg-[#dfe7e8] pb-10 print:bg-white print:pb-0">
      <CetakStyle ukuran={ukuran} />
      <PrintToolbar
        ukuran={ukuran}
        basePath={`${base}/bulan/${bulan}`}
        query={q}
        foto={foto}
        berkas={namaBerkas(p, owner.nama)}
        nav={{ prev: `${base}/bulan/${geserBulan(bulan, -1)}${sfx}`, next: `${base}/bulan/${geserBulan(bulan, 1)}${sfx}`, label: namaBulan(bulan) }}
        alt={{ href: `${base}/${minggu}${sfx}`, label: "Laporan mingguan" }}
      />
      <KertasCetak>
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
      </KertasCetak>
    </div>
  );
}
