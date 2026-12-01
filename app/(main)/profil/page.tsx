import { requireActive } from "@/lib/auth";
import { find } from "@/lib/db";
import { PushToggle } from "@/components/PushToggle";
import { LogoutButton } from "@/components/LogoutButton";
import { NotifPilihan } from "@/components/NotifPilihan";
import { jenisUntuk, mauNotif, NOTIF } from "@/lib/notif";
import { FotoProfil, ProfilForm } from "@/components/ProfilForm";

export const metadata = { title: "Profil" };

const PERAN: Record<string, string> = { magang: "Anak magang", pembimbing: "Pembimbing", admin: "Admin" };

export default async function Profil() {
  const u = await requireActive();
  const p = u.pembimbing_id ? await find("users", (x) => x.id === u.pembimbing_id) : undefined;
  const rows: [string, string][] = [
    ["Email", u.email],
    ["Peran", PERAN[u.peran] ?? u.peran],
    ...(u.peran === "magang" ? ([["Pembimbing", p?.nama ?? "Belum ditentukan"]] as [string, string][]) : []),
  ];
  return (
    <div className="space-y-4 lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
      <h1 className="hidden text-3xl font-extrabold text-teal lg:col-span-2 lg:block">Profil</h1>
      <section className="card space-y-5 p-5 lg:row-span-3 lg:p-6">
        <FotoProfil nama={u.nama} fotoUrl={u.foto_url} unggahan={!!u.foto_drive_id} />
        <dl className="space-y-2 rounded-xl bg-mint-50 p-3 text-sm">
          {rows.map(([a, b]) => (
            <div key={a} className="flex justify-between gap-4">
              <dt className="text-muted">{a}</dt>
              <dd className="min-w-0 truncate text-right font-semibold">{b}</dd>
            </div>
          ))}
          <p className="pt-1 text-xs text-muted">
            {u.peran === "magang" ? "Peran dan pembimbing diatur oleh admin." : "Peran diatur oleh admin."}
          </p>
        </dl>
        <ProfilForm
          awal={{ nama: u.nama, peran: u.peran, sekolah: u.sekolah, jurusan: u.jurusan, tgl_mulai: u.tgl_mulai, tgl_selesai: u.tgl_selesai }}
        />
      </section>
      <section className="card p-5">
        <h2 className="mb-2 font-bold text-teal">Notifikasi</h2>
        <PushToggle />
        <NotifPilihan
          items={jenisUntuk(u.peran).map((j) => ({ jenis: j, label: NOTIF[j].label, info: NOTIF[j].info, nyala: mauNotif(u, j) }))}
        />
      </section>
      <section className="card p-5 text-sm">
        <h2 className="mb-2 font-bold text-teal">Pasang JAM di HP</h2>
        <p className="text-muted"><b>Android (Chrome):</b> menu ⋮ → <i>Instal aplikasi</i> / <i>Tambahkan ke layar utama</i>.</p>
        <p className="mt-1 text-muted"><b>iPhone (Safari):</b> tombol Bagikan → <i>Tambahkan ke Layar Utama</i>.</p>
      </section>
      <LogoutButton className="btn-danger w-full lg:col-start-2 lg:w-auto lg:justify-self-end" />
    </div>
  );
}
