import { requireActive } from "@/lib/auth";
import { all, getSettings } from "@/lib/db";
import { daftarPembimbing } from "@/lib/data";
import { LiveRefresh, RefreshButton } from "@/components/LiveRefresh";
import { DaftarPengguna, KelolaStiker, Pendaftar, Pengaturan } from "@/components/AdminPanel";

export const metadata = { title: "Admin" };

function Card({ title, badge, action, children }: { title: string; badge?: number; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card p-5 lg:p-6">
      <h2 className="mb-3 flex items-center gap-2 font-bold text-teal">
        {title}
        {!!badge && <span className="chip bg-salmon text-ink">{badge}</span>}
        {action}
      </h2>
      {children}
    </section>
  );
}

export default async function Admin() {
  const me = await requireActive(["admin"]);
  const [users, stiker, settings, pembimbing] = await Promise.all([all("users"), all("stiker"), getSettings(), daftarPembimbing()]);
  const pick = (u: (typeof users)[number]) => ({
    id: u.id, nama: u.nama, email: u.email, peran: u.peran, status: u.status, sekolah: u.sekolah,
    jurusan: u.jurusan, pembimbing_id: u.pembimbing_id, tgl_mulai: u.tgl_mulai, didaftar_pada: u.didaftar_pada,
  });
  const menunggu = users.filter((u) => u.status === "menunggu").map(pick);
  const lain = users.filter((u) => u.status !== "menunggu").sort((a, b) => a.nama.localeCompare(b.nama)).map(pick);

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* New sign-ups appear without a manual reload: every 30 s while this page is open (the layout already refreshes on resume). */}
      <LiveRefresh everyMs={30000} onResume={false} />
      <h1 className="text-2xl font-extrabold text-teal lg:text-3xl">Admin</h1>
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4 lg:space-y-6">
          <Card title="Pendaftar baru" badge={menunggu.length} action={<RefreshButton />}>
            <Pendaftar users={menunggu} />
          </Card>
          <Card title={`Pengguna (${lain.length})`}>
            <DaftarPengguna users={lain} pembimbing={pembimbing.map((p) => ({ id: p.id, nama: p.nama }))} myId={me.id} />
          </Card>
        </div>
        <div className="space-y-4 lg:sticky lg:top-10 lg:space-y-6">
          <Card title="Stiker chat">
            <KelolaStiker stiker={stiker.filter((s) => s.aktif !== "tidak").map((s) => ({ id: s.id, nama: s.nama }))} />
          </Card>
          <Card title="Pengaturan">
            <Pengaturan settings={settings} />
          </Card>
        </div>
      </div>
    </div>
  );
}
