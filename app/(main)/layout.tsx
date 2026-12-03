import Link from "next/link";
import { isStaff, requireActive } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import { BottomNav } from "@/components/BottomNav";
import { WhatsNew } from "@/components/WhatsNew";
import { LiveRefresh, PullToRefresh } from "@/components/LiveRefresh";
import { OfflineSync } from "@/components/OfflineSync";
import { all } from "@/lib/db";
import { absensiSiap } from "@/lib/absensi/store";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActive();
  // Admin tab badge: accounts waiting for approval (users table is cached, so this is cheap).
  const menunggu = user.peran === "admin" ? (await all("users")).filter((u) => u.status === "menunggu").length : 0;
  // Perpustakaan tab badge for mentors and admins: works waiting for review.
  const tinjau = isStaff(user) ? (await all("karya")).filter((k) => k.status === "menunggu").length : 0;
  return (
    <div className="relative isolate mx-auto min-h-dvh max-w-md pb-28 lg:max-w-none lg:pb-12 lg:pl-64">
      {/* Mobile: a mint-to-blush wash with a coral glow behind the top of every page, fading into cream. */}
      <div aria-hidden="true" className="atas-warna pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 lg:hidden" />
      <header className="sticky top-[env(safe-area-inset-top)] z-20 flex items-center justify-between bg-linear-to-r from-mint/90 to-blush/90 px-5 pb-3 pt-4 backdrop-blur lg:hidden">
        <Link href="/"><Logo /></Link>
        <Link href="/profil" className="flex items-center gap-2">
          {user.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.foto_url} alt="" className="size-9 rounded-full ring-2 ring-mint" referrerPolicy="no-referrer" />
          ) : (
            <span className="grid size-9 place-items-center rounded-full bg-mint font-bold text-teal">{user.nama[0]}</span>
          )}
        </Link>
      </header>
      <main className="px-5 lg:mx-auto lg:max-w-6xl lg:px-10 lg:pt-10">
        <OfflineSync pemilik={user.id} />
        {children}
      </main>
      <WhatsNew />
      <LiveRefresh />
      <PullToRefresh />
      <BottomNav peran={user.peran} myId={user.id} nama={user.nama} fotoUrl={user.foto_url} menunggu={menunggu} tinjau={tinjau} absensi={absensiSiap()} />
    </div>
  );
}
