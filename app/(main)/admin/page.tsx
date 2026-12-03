import { requireActive } from "@/lib/auth";
import { all, getSettings } from "@/lib/db";
import { daftarPembimbing } from "@/lib/data";
import { LiveRefresh, RefreshButton } from "@/components/LiveRefresh";
import { randomBytes } from "node:crypto";
import { DaftarPengguna, KelolaStiker, Pendaftar, Pengaturan, PengaturanPengingat, PindahBimbingan } from "@/components/AdminPanel";
import { statusTerakhir } from "@/lib/pengingat";
import { pushEnabled } from "@/lib/push";
import { absensiSiap, bacaPengaturan, daftarInstalasi, instalasiOf } from "@/lib/absensi/store";
import { EditorArea, EditorShift, KelolaInstalasi } from "@/components/AdminAbsensi";
import { PanelMigrasi, type BarisStatus } from "@/components/AdminMigrasi";
import { dbUrl, paksaSheets, semuaStatus } from "@/lib/pg";

export const metadata = { title: "Admin" };

function Card({ title, badge, action, children, id }: { title: string; badge?: number; action?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="card scroll-mt-24 p-5 lg:p-6">
      <h2 className="mb-3 flex items-center gap-2 font-bold text-teal">
        {title}
        {!!badge && <span className="chip bg-salmon text-ink">{badge}</span>}
        {action}
      </h2>
      {children}
    </section>
  );
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ instalasi?: string; migrasi?: string }> }) {
  const me = await requireActive(["admin"]);
  const sp = await searchParams;
  const [users, stiker, settings, pembimbing] = await Promise.all([all("users"), all("stiker"), getSettings(), daftarPembimbing()]);
  const terakhir = await statusTerakhir().catch(() => ({ pengingat: "", ringkasan: "" }));
  // Shown only while CRON_SECRET is missing, as a ready-made value to paste into Vercel.
  const saranSecret = process.env.CRON_SECRET ? "" : randomBytes(24).toString("base64url");
  // Attendance settings of one installation (Postgres/Neon); errors here must not break the Admin page.
  const absen = absensiSiap()
    ? await (async () => {
        const daftar = await daftarInstalasi();
        const ins = sp.instalasi && daftar.some((i) => i.kode === sp.instalasi) ? sp.instalasi : instalasiOf(me);
        return { daftar, ins, peng: await bacaPengaturan(ins) };
      })().catch((e) => ({ galat: String(e?.message ?? e) }))
    : null;
  // Moving data from Sheets to Neon (Admin › Migrasi). Errors here must not break the Admin page.
  const migrasi = dbUrl()
    ? await semuaStatus()
        // JAM_DB=sheets (emergency switch): the app is on Sheets whatever the table says.
        .then((s) => (paksaSheets() ? s.map((x) => ({ ...x, mode: "sheets" as const })) : s) as unknown as BarisStatus[]).catch((e) => ({ galat: String(e?.message ?? e) }))
    : null;
  // Once everything is on Neon the card is hidden; /admin?migrasi=1 shows it again
  // (backup copy to Sheets, going back to Sheets).
  const tampilMigrasi = !!migrasi && ("galat" in migrasi || sp.migrasi === "1" || migrasi.some((s) => s.mode !== "neon"));
  const pick = (u: (typeof users)[number]) => ({
    instalasi: u.instalasi,
    id: u.id, nama: u.nama, email: u.email, peran: u.peran, status: u.status, sekolah: u.sekolah,
    jurusan: u.jurusan, pembimbing_id: u.pembimbing_id, tgl_mulai: u.tgl_mulai, tgl_selesai: u.tgl_selesai, didaftar_pada: u.didaftar_pada,
  });
  const menunggu = users.filter((u) => u.status === "menunggu").map(pick);
  const opsi = pembimbing.map((p) => ({ id: p.id, nama: p.nama }));
  // Interns per mentor ("" = none yet), for the bulk move. Rejected sign-ups don't count.
  const jumlah: Record<string, number> = {};
  for (const u of users) if (u.peran === "magang" && u.status !== "ditolak") jumlah[u.pembimbing_id] = (jumlah[u.pembimbing_id] ?? 0) + 1;
  const lain = users.filter((u) => u.status !== "menunggu").sort((a, b) => a.nama.localeCompare(b.nama)).map(pick);

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* New sign-ups appear without a manual reload: every 30 s while this page is open (the layout already refreshes on resume). */}
      <LiveRefresh everyMs={30000} onResume={false} />
      <h1 className="text-2xl font-extrabold text-teal lg:text-3xl">Admin</h1>
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4 lg:space-y-6">
          <Card title="Pendaftar baru" badge={menunggu.length} action={<RefreshButton />}>
            <Pendaftar users={menunggu} pembimbing={opsi} />
          </Card>
          <Card title={`Pengguna (${lain.length})`}>
            <DaftarPengguna users={lain} pembimbing={opsi} myId={me.id} instalasi={absen && "daftar" in absen && absen.daftar.length > 1 ? absen.daftar : []} />
          </Card>
          <Card title="Absensi · area" id="absensi">
            {!absen ? (
              <SetupAbsensi />
            ) : "galat" in absen ? (
              <p className="rounded-xl bg-blush p-3 text-sm">Database belum bisa dibaca: {absen.galat}. Periksa DATABASE_URL di Vercel.</p>
            ) : (
              <div className="space-y-5">
                <KelolaInstalasi instalasi={absen.ins} nama={absen.peng.nama} daftar={absen.daftar} />
                <EditorArea key={absen.ins} instalasi={absen.ins} area={absen.peng.area} />
              </div>
            )}
          </Card>
          {migrasi && tampilMigrasi && (
            <Card title="Database · migrasi ke Neon" id="migrasi">
              {"galat" in migrasi ? (
                <p className="rounded-xl bg-blush p-3 text-sm">Database belum bisa dibaca: {migrasi.galat}. Periksa DATABASE_URL di Vercel.</p>
              ) : (
                <PanelMigrasi status={migrasi} />
              )}
            </Card>
          )}
        </div>
        <div className="space-y-4 lg:sticky lg:top-10 lg:space-y-6">
          <Card title="Pindahkan anak bimbingan">
            <PindahBimbingan pembimbing={opsi} jumlah={jumlah} />
          </Card>
          <Card title="Stiker chat">
            <KelolaStiker stiker={stiker.filter((s) => s.aktif !== "tidak").map((s) => ({ id: s.id, nama: s.nama }))} />
          </Card>
          {absen && "peng" in absen && (
            <Card title="Absensi · shift">
              <EditorShift key={absen.ins} instalasi={absen.ins} shift={absen.peng.shift} hariKerja={absen.peng.hari_kerja} />
            </Card>
          )}
          <Card title="Pengaturan">
            <Pengaturan settings={settings} />
          </Card>
          <Card title="Pengingat & ringkasan">
            <PengaturanPengingat
              jam={settings.jam_pengingat}
              ringkasan={settings.ringkasan_mingguan}
              terakhir={terakhir}
              saranSecret={saranSecret}
              pushSiap={pushEnabled()}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}

function SetupAbsensi() {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-sm">
      <li>
        Di <a className="font-semibold text-salmon-700 underline" href="https://console.neon.tech" target="_blank" rel="noreferrer">console.neon.tech</a>, buka proyek Neon Anda
        (region <b>AWS Asia Pacific (Singapore)</b>, sama dengan Vercel).
      </li>
      <li>Klik <b>Connect</b>, pilih koneksi <b>pooled</b>, lalu salin <i>connection string</i> (diawali <code>postgresql://</code>).</li>
      <li>
        Di Vercel (proyek JAM) › Settings › Environment Variables, tambahkan <code>DATABASE_URL</code> berisi string tadi, lalu Redeploy.
        Jangan kirim string ini lewat chat: isinya kata sandi database.
      </li>
      <li>Selesai. Tabel absensi dibuat otomatis saat halaman ini dibuka lagi.</li>
    </ol>
  );
}
