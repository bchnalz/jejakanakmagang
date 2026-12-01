import Link from "next/link";
import { notFound } from "next/navigation";
import { getSettings } from "@/lib/db";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

/** Public Perpustakaan: no login, read-only. The whole section is 404 while it is switched off. */
export default async function PustakaPublikLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  if (s.pustaka_publik !== "1") notFound();
  return (
    <div className="relative isolate min-h-dvh">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-56 rounded-b-[48px] bg-mint" />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-6 lg:px-10 lg:pt-10">
        <Link href="/pustaka"><Logo /></Link>
        <Link href="/" className="text-sm font-semibold text-teal underline underline-offset-2">Masuk JAM</Link>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-12 pt-8 lg:px-10">{children}</main>
      <footer className="mx-auto max-w-6xl px-5 pb-10 text-xs text-muted lg:px-10">
        Karya anak magang {s.nama_instansi && s.nama_instansi !== "Nama Instansi" ? `di ${s.nama_instansi}` : ""}, ditampilkan dengan izin pembuatnya.
        Hak cipta tetap milik pembuat karya.
      </footer>
    </div>
  );
}
