import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { find } from "@/lib/db";
import { hariMinggu, kegiatanMinggu } from "@/lib/data";
import { isDate, mondayOf, today } from "@/lib/week";
import { WeekView } from "@/components/WeekView";

export const metadata = { title: "Laporan anak magang" };

export default async function PantauDetail({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ minggu?: string }>;
}) {
  await requireActive(["pembimbing", "admin"]);
  const { userId } = await params;
  const { minggu } = await searchParams;
  const owner = await find("users", (u) => u.id === userId);
  if (!owner) notFound();
  const monday = mondayOf(isDate(minggu) ? minggu : today());
  const items = await kegiatanMinggu(owner.id, monday);
  const days = await hariMinggu(monday, items);
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <Link href="/pantau" className="grid size-9 place-items-center rounded-full bg-white text-teal shadow">‹</Link>
        <div>
          <h1 className="text-xl font-extrabold text-teal">{owner.nama}</h1>
          <p className="text-xs text-muted">{[owner.sekolah, owner.jurusan].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <WeekView owner={owner} monday={monday} days={days} items={items} editable={false} basePath={`/pantau/${owner.id}`} />
    </>
  );
}
