import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { all } from "@/lib/db";
import { daftarMagang } from "@/lib/data";
import { addDays, mondayOf, today } from "@/lib/week";

export const metadata = { title: "Pantau" };

export default async function Pantau({ searchParams }: { searchParams: Promise<{ semua?: string }> }) {
  const me = await requireActive(["pembimbing", "admin"]);
  const { semua } = await searchParams;
  const now = today();
  const monday = mondayOf(now);
  const [magang, kegiatan, users] = await Promise.all([daftarMagang(), all("kegiatan"), all("users")]);
  const punyaBimbingan = magang.some((m) => m.pembimbing_id === me.id);
  const tampilSemua = semua === "1" || !punyaBimbingan;
  const list = tampilSemua ? magang : magang.filter((m) => m.pembimbing_id === me.id);
  const nama = Object.fromEntries(users.map((u) => [u.id, u.nama]));
  const weekEnd = addDays(monday, 6);

  return (
    <>
      <h1 className="text-2xl font-extrabold text-teal">Pantau anak magang</h1>
      <p className="mb-4 text-sm text-muted">Catatan harian bisa dilihat kapan saja. Tidak perlu verifikasi di app.</p>

      {punyaBimbingan && (
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-teal-50 p-1 text-sm font-semibold">
          <Link href="/pantau" className={`rounded-full py-2 text-center ${!tampilSemua ? "bg-teal text-white" : "text-teal"}`}>Bimbingan saya</Link>
          <Link href="/pantau?semua=1" className={`rounded-full py-2 text-center ${tampilSemua ? "bg-teal text-white" : "text-teal"}`}>Semua</Link>
        </div>
      )}

      {list.length === 0 && <p className="card p-5 text-sm text-muted">Belum ada anak magang aktif.</p>}

      <ul className="space-y-3">
        {list.map((m) => {
          const mine = kegiatan.filter((k) => k.user_id === m.id);
          const week = mine.filter((k) => k.tanggal >= monday && k.tanggal <= weekEnd);
          const hariIni = mine.some((k) => k.tanggal === now);
          const hariTerisi = new Set(week.map((k) => k.tanggal)).size;
          return (
            <li key={m.id}>
              <Link href={`/pantau/${m.id}`} className="card flex items-center gap-3 p-4 active:scale-[0.99]">
                {m.foto_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.foto_url} alt="" className="size-12 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <span className="grid size-12 place-items-center rounded-full bg-mint text-lg font-bold text-teal">{m.nama[0]}</span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{m.nama}</div>
                  <div className="truncate text-xs text-muted">
                    {m.sekolah}{m.pembimbing_id && nama[m.pembimbing_id] ? ` · ${nama[m.pembimbing_id]}` : ""}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className={`chip ${hariIni ? "bg-mint text-teal" : "bg-blush text-teal-700"}`}>
                      {hariIni ? "Sudah isi hari ini" : "Belum isi hari ini"}
                    </span>
                    <span className="chip bg-teal-50 text-teal">{hariTerisi} hari minggu ini</span>
                  </div>
                </div>
                <span className="text-xl text-muted">›</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
