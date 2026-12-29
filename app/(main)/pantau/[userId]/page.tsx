import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { find } from "@/lib/db";
import { hariMinggu, kegiatanMinggu } from "@/lib/data";
import { catatanMinggu } from "@/lib/catatan";
import { tandaMirip } from "@/lib/mirip-server";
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
  const me = await requireActive(["pembimbing", "admin"]);
  const { userId } = await params;
  const { minggu } = await searchParams;
  const owner = await find("users", (u) => u.id === userId);
  if (!owner) notFound();
  const monday = mondayOf(isDate(minggu) ? minggu : today());
  const [items, catatan] = await Promise.all([kegiatanMinggu(owner.id, monday), catatanMinggu(owner.id, monday)]);
  const pembimbing = owner.pembimbing_id ? await find("users", (u) => u.id === owner.pembimbing_id) : undefined;
  const [days, mirip] = await Promise.all([hariMinggu(monday, items), owner.peran === "magang" ? tandaMirip(owner.id, items) : {}]);
  return (
    <>
      <div className="mb-4 flex items-center gap-3 lg:mb-6 lg:gap-4">
        <Link href="/pantau" className="grid size-9 place-items-center rounded-full bg-white text-teal shadow lg:size-10 lg:hover:bg-mint">‹</Link>
        <div>
          <h1 className="text-xl font-extrabold text-teal lg:text-3xl">{owner.nama}</h1>
          <p className="text-xs text-muted lg:text-sm">{[owner.sekolah, owner.jurusan].filter(Boolean).join(" · ")}</p>
          <p className="text-xs text-muted lg:text-sm">Pembimbing: {pembimbing?.nama ?? "belum ditentukan"}</p>
        </div>
      </div>
      <WeekView owner={owner} monday={monday} days={days} items={items} editable={false} basePath={`/pantau/${owner.id}`}
        catatan={catatan}
        mirip={mirip}
        viewer={{ id: me.id, admin: me.peran === "admin", bisaTulis: owner.peran === "magang" && owner.id !== me.id }}
      />
    </>
  );
}
