import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { isConfigured } from "@/lib/config";
import { daftarPembimbing } from "@/lib/data";
import { Logo, LogoFull } from "@/components/Logo";
import { GoogleButton } from "@/components/GoogleButton";
import { RegisterForm } from "@/components/RegisterForm";
import { LogoutButton } from "@/components/LogoutButton";
import { LiveRefresh } from "@/components/LiveRefresh";

export const dynamic = "force-dynamic";

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className={`relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-6 lg:px-10 lg:pt-10 ${wide ? "lg:max-w-5xl" : ""}`}>
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 rounded-b-[48px] bg-mint" />
      <Logo />
      <div className="mt-8 flex-1 lg:mt-14">{children}</div>
    </main>
  );
}

export default async function Home() {
  if (!isConfigured()) redirect("/setup");
  const me = await getMe();

  if (!me) {
    return (
      <Shell wide>
        <section className="card overflow-hidden lg:grid lg:grid-cols-[1.1fr_1fr]">
          <div className="bg-logo-teal px-6 pb-8 pt-4 text-center text-white lg:flex lg:flex-col lg:justify-center lg:px-12 lg:py-12 lg:text-left">
            <LogoFull size={220} className="mx-auto -mb-2 animate-dissolve lg:mx-0 lg:-ml-4 lg:size-64!" />
            <h1 className="text-2xl font-extrabold leading-tight lg:text-[2rem]">Catat jejakmu tiap hari,<br />cetak tiap minggu.</h1>
            <p className="mx-auto mt-3 max-w-xs text-sm text-mint/90 lg:mx-0 lg:mt-5 lg:max-w-sm lg:text-base">
              Tulis kegiatan magang dan foto langsung dari HP. Tiap minggu tinggal cetak, jepret di buku, lalu minta tanda tangan.
            </p>
          </div>
          <div className="space-y-5 px-6 py-7 lg:flex lg:flex-col lg:justify-center lg:space-y-6 lg:px-12 lg:py-14">
            <ol className="space-y-3 text-sm">
              {[
                ["1", "Catat kegiatan + foto setiap hari"],
                ["2", "Pembimbing bisa memantau kapan saja"],
                ["3", "Cetak laporan mingguan, jepret ke buku"],
              ].map(([n, t]) => (
                <li key={n} className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-salmon text-xs font-bold text-ink">{n}</span>
                  <span className="font-medium">{t}</span>
                </li>
              ))}
            </ol>
            <GoogleButton />
            <p className="text-center text-xs text-muted">Belum punya akun? Masuk dengan Google, lalu isi formulir pendaftaran.</p>
            <p className="text-center text-xs"><Link href="/privacy" className="font-semibold text-teal underline">Kebijakan privasi</Link></p>
          </div>
        </section>
      </Shell>
    );
  }

  if (!me.user) {
    const pembimbing = (await daftarPembimbing()).map((p) => ({ id: p.id, nama: p.nama }));
    return (
      <Shell>
        <RegisterForm nama={me.session.name} email={me.session.email} pembimbing={pembimbing} />
        <div className="mt-4 text-center"><LogoutButton className="text-sm font-semibold text-muted underline" /></div>
      </Shell>
    );
  }

  if (me.user.status === "aktif") redirect(me.user.peran === "magang" ? "/beranda" : "/pantau");

  const ditolak = me.user.status === "ditolak" || me.user.status === "nonaktif";
  return (
    <Shell>
      {/* Waiting for approval: check every 30 s, so the app opens by itself once approved. */}
      {!ditolak && <LiveRefresh everyMs={30000} />}
      <section className="card animate-dissolve p-7 text-center">
        <div className={`mx-auto mb-4 grid size-16 place-items-center rounded-full ${ditolak ? "bg-blush text-teal-700" : "bg-mint text-teal"}`}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {ditolak ? <path d="M6 6l12 12M18 6 6 18" /> : <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
          </svg>
        </div>
        <h1 className="text-xl font-bold text-teal">{ditolak ? "Akun tidak aktif" : "Menunggu konfirmasi"}</h1>
        <p className="mt-2 text-sm text-muted">
          {ditolak
            ? "Akunmu belum bisa dipakai. Hubungi admin atau pembimbing jika ini keliru."
            : `Halo ${me.user.nama}, pendaftaranmu sudah masuk. Admin akan mengonfirmasi akunmu; halaman ini akan terbuka sendiri setelah disetujui.`}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <a href="/" className="btn-primary">Cek lagi</a>
          <LogoutButton />
        </div>
      </section>
    </Shell>
  );
}
