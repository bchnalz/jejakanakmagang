import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { hariMinggu, kegiatanMinggu } from "@/lib/data";
import { isDate, mondayOf, today } from "@/lib/week";
import { WeekView } from "@/components/WeekView";

export const metadata = { title: "Beranda" };

export default async function Beranda({ searchParams }: { searchParams: Promise<{ minggu?: string }> }) {
  const user = await requireActive();
  if (user.peran === "pembimbing") redirect("/pantau");
  const { minggu } = await searchParams;
  const monday = mondayOf(isDate(minggu) ? minggu : today());
  const items = await kegiatanMinggu(user.id, monday);
  const days = await hariMinggu(monday, items);

  return (
    <>
      <h1 className="mb-4 text-2xl font-extrabold text-teal lg:mb-6 lg:text-3xl">Halo, {user.nama.split(" ")[0]} 👋</h1>
      <WeekView owner={user} monday={monday} days={days} items={items} editable basePath="/beranda" />
      <Link
        href={`/kegiatan/baru?tanggal=${today()}`}
        className="fixed bottom-24 right-5 z-20 flex items-center gap-2 rounded-full bg-salmon px-5 py-4 font-bold text-white shadow-lg shadow-salmon/40 active:scale-95 md:right-[calc(50%-13rem)] lg:hidden"
      >
        <span className="text-xl leading-none">+</span> Kegiatan
      </Link>
    </>
  );
}
