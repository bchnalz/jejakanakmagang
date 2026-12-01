import { requireActive } from "@/lib/auth";
import { find } from "@/lib/db";
import { tanggalPanjang, isDate } from "@/lib/week";
import { PushToggle } from "@/components/PushToggle";
import { LogoutButton } from "@/components/LogoutButton";

export const metadata = { title: "Profil" };

export default async function Profil() {
  const u = await requireActive();
  const p = u.pembimbing_id ? await find("users", (x) => x.id === u.pembimbing_id) : undefined;
  const rows: [string, string][] = [
    ["Email", u.email],
    ["Peran", u.peran],
    ...(u.peran === "magang"
      ? ([
          ["Sekolah", u.sekolah],
          ["Jurusan", u.jurusan || "–"],
          ["Periode", `${isDate(u.tgl_mulai) ? tanggalPanjang(u.tgl_mulai) : "?"} – ${isDate(u.tgl_selesai) ? tanggalPanjang(u.tgl_selesai) : "?"}`],
          ["Pembimbing", p?.nama ?? "Belum ditentukan"],
        ] as [string, string][])
      : []),
  ];
  return (
    <div className="space-y-4">
      <section className="card p-5">
        <h1 className="text-xl font-extrabold text-teal">{u.nama}</h1>
        <dl className="mt-3 space-y-2 text-sm">
          {rows.map(([a, b]) => (
            <div key={a} className="flex justify-between gap-4">
              <dt className="text-muted">{a}</dt>
              <dd className="text-right font-semibold">{b}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card p-5">
        <h2 className="mb-2 font-bold text-teal">Notifikasi chat</h2>
        <PushToggle />
      </section>
      <section className="card p-5 text-sm">
        <h2 className="mb-2 font-bold text-teal">Pasang JAM di HP</h2>
        <p className="text-muted"><b>Android (Chrome):</b> menu ⋮ → <i>Instal aplikasi</i> / <i>Tambahkan ke layar utama</i>.</p>
        <p className="mt-1 text-muted"><b>iPhone (Safari):</b> tombol Bagikan → <i>Tambahkan ke Layar Utama</i>.</p>
      </section>
      <LogoutButton className="btn-danger w-full" />
    </div>
  );
}
