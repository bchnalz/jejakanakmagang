import Link from "next/link";

/** Switch between the activity overview and the attendance overview on Pantau. */
export function TabPantau({ aktif }: { aktif: "kegiatan" | "absensi" }) {
  const cls = (on: boolean) => `rounded-full px-4 py-2 text-center ${on ? "bg-salmon text-ink" : "text-teal"}`;
  return (
    <div className="mb-4 flex items-center justify-between gap-3 lg:mb-6">
      <h1 className="text-2xl font-extrabold text-teal lg:text-3xl">{aktif === "absensi" ? "Absensi" : "Pantau anak magang"}</h1>
      <nav className="grid shrink-0 grid-cols-2 gap-1 rounded-full bg-white p-1 text-sm font-semibold shadow-sm" aria-label="Pantau">
        <Link href="/pantau" className={cls(aktif === "kegiatan")} aria-current={aktif === "kegiatan" ? "page" : undefined}>Kegiatan</Link>
        <Link href="/pantau/absensi" className={cls(aktif === "absensi")} aria-current={aktif === "absensi" ? "page" : undefined}>Absensi</Link>
      </nav>
    </div>
  );
}
