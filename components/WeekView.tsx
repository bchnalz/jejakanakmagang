import Link from "next/link";
import type { User } from "@/lib/db";
import type { KegiatanLengkap } from "@/lib/data";
import type { CatatanTampil } from "@/lib/catatan";
import type { TandaMirip } from "@/lib/mirip";
import { CatatanHari } from "./CatatanHari";
import { addDays, hari, mingguKe, mondayOf, rentang, tanggalPendek, today } from "@/lib/week";

export function WeekView({
  owner,
  monday,
  days,
  items,
  editable,
  basePath,
  catatan = [],
  viewer,
  mirip = {},
}: {
  owner: User;
  monday: string;
  days: string[];
  items: KegiatanLengkap[];
  editable: boolean;
  basePath: string;
  /** Mentor notes and "sudah dibaca" marks for this week. */
  catatan?: CatatanTampil[];
  /** Who is looking; bisaTulis = a mentor or admin looking at someone else's week. */
  viewer?: { id: string; admin: boolean; bisaTulis: boolean };
  /** Mentors only: activities that match another intern's report. */
  mirip?: Record<string, TandaMirip>;
}) {
  const ke = mingguKe(monday, owner.tgl_mulai);
  const now = today();
  const thisMonday = mondayOf(now);
  const filled = days.filter((d) => items.some((k) => k.tanggal === d)).length;
  const fotoCount = items.reduce((n, k) => n + k.fotos.length, 0);

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[320px_minmax(0,1fr)]">
      <section className="card overflow-hidden lg:sticky lg:top-10">
        <div className="bg-teal px-5 pb-5 pt-4 text-white">
          {/* Label gets the full row width; the arrows sit together in one
              compact control so they never crowd the date. */}
          <div className="flex items-start justify-between gap-3">
            <div key={monday} className="animate-dissolve min-w-0 pt-0.5">
              <div className="text-xs font-semibold uppercase tracking-widest text-mint/80">{ke && ke > 0 ? `Minggu ke-${ke}` : "Minggu"}</div>
              <div className="mt-1 text-lg font-bold leading-snug">{rentang(monday, days.length)}</div>
              {monday !== thisMonday && (
                <Link href={`${basePath}?minggu=${thisMonday}`} className="mt-1.5 inline-block text-xs font-semibold text-mint underline underline-offset-2">
                  Kembali ke minggu ini
                </Link>
              )}
            </div>
            <div className="flex shrink-0 items-center rounded-full bg-white/10 p-0.5" role="group" aria-label="Pindah minggu">
              <Link href={`${basePath}?minggu=${addDays(monday, -7)}`} className="grid h-9 w-10 place-items-center rounded-full transition hover:bg-white/15 active:scale-90" aria-label="Minggu sebelumnya">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
              </Link>
              <span className="h-5 w-px bg-white/20" aria-hidden="true" />
              <Link href={`${basePath}?minggu=${addDays(monday, 7)}`} className="grid h-9 w-10 place-items-center rounded-full transition hover:bg-white/15 active:scale-90" aria-label="Minggu berikutnya">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <Stat n={`${filled}/${days.length}`} l="hari terisi" />
            <Stat n={String(items.length)} l="kegiatan" />
            <Stat n={String(fotoCount)} l="foto" />
          </div>
        </div>
        <div className="flex gap-2 p-3">
          <Link href={`/cetak/${owner.id}/${monday}`} target="_blank" className="btn-accent flex-1">Cetak / PDF minggu ini</Link>
          <Link href={`/cetak/${owner.id}/bulan/${addDays(monday, 3).slice(0, 7)}`} target="_blank" className="btn-ghost shrink-0 px-4" title="Laporan sebulan penuh, bisa disimpan sebagai PDF">Bulanan</Link>
        </div>
        <ol className="hidden border-t border-teal/10 px-3 py-3 lg:block">
          {days.map((d) => {
            const n = items.filter((k) => k.tanggal === d).length;
            return (
              <li key={d}>
                <a href={`#hari-${d}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-teal-50">
                  <span className={d === now ? "font-bold text-salmon-700" : "font-semibold text-teal"}>
                    {hari(d)} <span className="font-normal text-muted">{tanggalPendek(d)}</span>
                  </span>
                  <span className={`chip ${n ? "bg-mint text-teal" : d < now ? "bg-blush text-teal-700" : "bg-cream text-muted"}`}>
                    {n ? `${n} kegiatan` : d < now ? "kosong" : "–"}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </section>

      <div key={monday} className="animate-dissolve space-y-4">
      {days.map((d) => {
        const list = items.filter((k) => k.tanggal === d);
        const isToday = d === now;
        const past = d < now;
        return (
          <section key={d} id={`hari-${d}`} className={`card scroll-mt-24 p-4 lg:scroll-mt-10 lg:p-5 ${isToday ? "ring-2 ring-salmon" : ""}`}>
            <header className="mb-2 flex items-center justify-between">
              <div>
                <span className="font-bold text-teal">{hari(d)}</span>
                <span className="ml-2 text-sm text-muted">{tanggalPendek(d)}</span>
                {isToday && <span className="chip ml-2 bg-salmon text-ink">Hari ini</span>}
              </div>
              {editable && (
                <Link href={`/kegiatan/baru?tanggal=${d}`} className="grid size-8 place-items-center rounded-full bg-teal-50 text-lg font-bold text-teal" aria-label={`Tambah kegiatan ${hari(d)}`}>+</Link>
              )}
            </header>
            {list.length === 0 ? (
              <p className={`rounded-xl px-3 py-2.5 text-sm ${past ? "bg-blush/60 text-teal-700" : "bg-cream text-muted"}`}>
                {past ? "Belum diisi" : "Belum ada kegiatan"}
              </p>
            ) : (
              <ul className="space-y-3">
                {list.map((k) => (
                  <li key={k.id} className="rounded-xl bg-mint-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-teal">
                        <span>{k.jam_mulai || k.jam_selesai ? `${k.jam_mulai || "?"}–${k.jam_selesai || "?"}` : "Jam tidak diisi"}</span>
                        {k.ruangan && (
                          <span className="inline-flex min-w-0 items-center gap-1 text-teal-700">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                            <span className="sr-only">Ruangan: </span>
                            <span className="break-words">{k.ruangan}</span>
                          </span>
                        )}
                        {k.kategori && <span className="chip bg-white text-teal">{k.kategori}</span>}
                      </div>
                      {editable && <Link href={`/kegiatan/${k.id}`} className="text-xs font-semibold text-salmon-700">Ubah</Link>}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{k.uraian}</p>
                    {mirip[k.id] && (
                      <p className="mt-1.5 rounded-lg border border-salmon-600/40 bg-[#fff4e5] px-2.5 py-1.5 text-xs text-ink">
                        <span className="font-bold">Mirip laporan {mirip[k.id].nama}</span> ({hari(mirip[k.id].tanggal)}, {tanggalPendek(mirip[k.id].tanggal)}, {mirip[k.id].persen}% sama) ·{" "}
                        {(mirip[k.id].lebihDulu === "teman" ? mirip[k.id].nama : owner.nama).split(" ")[0]} menulis lebih dulu
                      </p>
                    )}
                    {k.fotos.length > 0 && (
                      <div className="mt-2 grid grid-cols-4 gap-1.5 lg:grid-cols-6 lg:gap-2">
                        {k.fotos.map((f) => (
                          <a key={f.id} href={`/api/foto/${f.id}`} target="_blank" className="block aspect-square overflow-hidden rounded-lg bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={`/api/foto/${f.id}`} alt={f.keterangan || "Foto kegiatan"} loading="lazy" className="size-full object-cover" />
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {viewer && d <= now && (
              <CatatanHari
                magangId={owner.id}
                tanggal={d}
                items={catatan.filter((c) => c.tanggal === d)}
                viewerId={viewer.id}
                viewerAdmin={viewer.admin}
                bisaTulis={viewer.bisaTulis}
              />
            )}
          </section>
        );
      })}
      </div>
    </div>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <div className="rounded-xl bg-white/10 py-2">
      <div className="text-lg font-extrabold">{n}</div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-mint/80">{l}</div>
    </div>
  );
}
