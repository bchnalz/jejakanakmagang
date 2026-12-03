import type { HariRekap } from "@/lib/absensi/layanan";
import { LABEL_STATUS } from "@/lib/absensi/rekap";
import { hari, tanggalPendek } from "@/lib/week";
import { TabelHari } from "./AbsenTabel";

// This week's attendance as seven small dots under today's card (S S R K J S M).
// Green = on time, yellow = late (or no check-out), dark grey = no attendance.
// Tapping the strip opens the full log for the week.

type Titik = { warna: string; ikon: "cek" | "seru" | "huruf" | null; huruf?: string; label: string };

function titik({ status, row }: HariRekap): Titik {
  const telat = !!row && row.terlambat_menit > 0;
  switch (status) {
    case "hadir":
    case "berlangsung":
      return telat
        ? { warna: "bg-kuning text-ink", ikon: "cek", label: `Hadir, terlambat ${row!.terlambat_menit} menit` }
        : { warna: "bg-hijau text-white", ikon: "cek", label: status === "berlangsung" ? "Sedang bertugas" : "Hadir tepat waktu" };
    case "terlambat":
      return { warna: "bg-kuning text-ink", ikon: "cek", label: `Terlambat ${row?.terlambat_menit ?? 0} menit` };
    case "tanpa_pulang":
      return { warna: "bg-kuning text-ink", ikon: "seru", label: LABEL_STATUS.tanpa_pulang };
    case "izin":
      return { warna: "bg-teal-50 text-teal ring-1 ring-teal/20", ikon: "huruf", huruf: "I", label: "Izin" };
    case "sakit":
      return { warna: "bg-teal-50 text-teal ring-1 ring-teal/20", ikon: "huruf", huruf: "S", label: "Sakit" };
    case "alpa":
      return { warna: "bg-abu text-white", ikon: null, label: "Tidak ada absensi" };
    case "belum":
      return { warna: "bg-abu/20", ikon: null, label: "Belum absen" };
    case "libur":
      return { warna: "bg-abu/20", ikon: null, label: "Libur" };
    default:
      return { warna: "bg-abu/20", ikon: null, label: "Belum tiba" };
  }
}

const HURUF = ["S", "S", "R", "K", "J", "S", "M"];

export function AbsenMinggu({ hari: list, hariIni, namaShift }: { hari: HariRekap[]; hariIni: string; namaShift: Record<string, string> }) {
  return (
    <details className="card group mb-4 overflow-hidden">
      <summary className="cursor-pointer list-none p-4 lg:p-5 [&::-webkit-details-marker]:hidden">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-bold text-teal">Minggu ini</span>
          <span className="flex items-center gap-1 text-xs font-semibold text-salmon-700">
            <span className="group-open:hidden">Lihat log</span>
            <span className="hidden group-open:inline">Tutup</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-open:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </span>
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {list.map((h, i) => {
            const t = titik(h);
            const kini = h.tanggal === hariIni;
            return (
              <li key={h.tanggal} className="flex flex-col items-center gap-1.5">
                <span className={`text-[11px] font-bold ${kini ? "text-salmon-700" : "text-muted"}`} aria-hidden="true">{HURUF[i]}</span>
                <span
                  title={`${hari(h.tanggal)} ${tanggalPendek(h.tanggal)}: ${t.label}`}
                  className={`grid size-8 place-items-center rounded-full ${t.warna} ${kini ? "ring-2 ring-salmon ring-offset-2 ring-offset-white" : ""}`}
                >
                  {t.ikon === "cek" && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  )}
                  {t.ikon === "seru" && <span className="text-sm font-extrabold" aria-hidden="true">!</span>}
                  {t.ikon === "huruf" && <span className="text-xs font-extrabold" aria-hidden="true">{t.huruf}</span>}
                  <span className="sr-only">{hari(h.tanggal)} {tanggalPendek(h.tanggal)}: {t.label}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </summary>
      <div className="border-t border-teal-50 px-4 pb-4 pt-2 lg:px-5">
        <TabelHari hari={list} namaShift={namaShift} />
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
          <span><i className="mr-1 inline-block size-2.5 rounded-full bg-hijau align-middle" />Tepat waktu</span>
          <span><i className="mr-1 inline-block size-2.5 rounded-full bg-kuning align-middle" />Terlambat / tidak absen pulang</span>
          <span><i className="mr-1 inline-block size-2.5 rounded-full bg-abu align-middle" />Tidak ada absensi</span>
          <span><i className="mr-1 inline-block size-2.5 rounded-full bg-teal-50 align-middle ring-1 ring-teal/20" />Izin / sakit</span>
        </p>
      </div>
    </details>
  );
}
