import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { hariMinggu, kegiatanMinggu } from "@/lib/data";
import { catatanMinggu } from "@/lib/catatan";
import { isDate, mondayOf, today } from "@/lib/week";
import { WeekView } from "@/components/WeekView";
import { Portal } from "@/components/Portal";
import { AntreanKirim } from "@/components/OfflineSync";
import { AbsenGeser } from "@/components/AbsenGeser";
import { dataKartuAbsen } from "@/lib/absensi/layanan";

export const metadata = { title: "Beranda" };

export default async function Beranda({ searchParams }: { searchParams: Promise<{ minggu?: string }> }) {
  const user = await requireActive();
  if (user.peran === "pembimbing") redirect("/pantau");
  const { minggu } = await searchParams;
  const monday = mondayOf(isDate(minggu) ? minggu : today());
  const [items, catatan] = await Promise.all([kegiatanMinggu(user.id, monday), catatanMinggu(user.id, monday)]);
  const days = await hariMinggu(monday, items);
  // Attendance card for interns; hidden if the database is not set up or unreachable.
  const absen = user.peran === "magang" ? await dataKartuAbsen(user).catch((e) => (console.error(e), null)) : null;

  return (
    <>
      <h1 className="mb-4 text-2xl font-extrabold text-teal lg:mb-6 lg:text-3xl">Halo, {user.nama.split(" ")[0]} 👋</h1>
      {absen && <AbsenGeser pemilik={user.id} {...absen} />}
      <AntreanKirim pemilik={user.id} />
      <WeekView owner={user} monday={monday} days={days} items={items} editable basePath="/beranda" catatan={catatan} viewer={{ id: user.id, admin: user.peran === "admin", bisaTulis: false }} />
      {/* Room so the floating button never covers the last entry. */}
      <div className="h-20 lg:hidden" aria-hidden="true" />
      <Portal>
      <Link
        href="/kegiatan/baru"
        className="animate-dissolve fixed bottom-[calc(76px+max(env(safe-area-inset-bottom),0.5rem))] right-5 z-20 flex items-center gap-2 rounded-full bg-salmon px-5 py-4 font-bold text-ink shadow-lg shadow-salmon/40 active:scale-95 md:right-[calc(50%-13rem)] lg:hidden"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg> Kegiatan
      </Link>
      </Portal>
    </>
  );
}
