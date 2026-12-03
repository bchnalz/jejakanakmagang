import type { Absen, Pengajuan } from "@/lib/absensi/store";
import type { HariRekap } from "@/lib/absensi/layanan";
import { LABEL_STATUS, WARNA_STATUS, menitPendek, menitTeks, type Jumlah, type StatusHari } from "@/lib/absensi/rekap";
import { jamWib } from "@/lib/absensi/jadwal";
import { hari, tanggalPanjang, tanggalPendek } from "@/lib/week";

export function ChipStatus({ s, kecil }: { s: StatusHari; kecil?: boolean }) {
  if (s === "nanti") return null;
  return <span className={`chip whitespace-nowrap ${kecil ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"} ${WARNA_STATUS[s]}`}>{LABEL_STATUS[s]}</span>;
}

export function TandaOffline({ r, jenis }: { r: Absen; jenis: "masuk" | "pulang" }) {
  const off = jenis === "masuk" ? r.masuk_offline : r.pulang_offline;
  return off ? <span title="Dikirim tertunda (tanpa sinyal)" className="ml-0.5 text-[10px] text-muted">⏳</span> : null;
}

export function Ringkasan({ j }: { j: Jumlah }) {
  const kotak: [string, string | number, string?][] = [
    ["Hadir", j.hadir],
    ["Terlambat", j.terlambat, j.menitTerlambat ? menitTeks(j.menitTerlambat) : undefined],
    ["Izin", j.izin],
    ["Sakit", j.sakit],
    ["Alpa", j.alpa],
    ["Tanpa pulang", j.tanpaPulang],
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {kotak.map(([l, n, sub]) => (
        <div key={l} className="rounded-xl bg-mint-50 p-2 text-center">
          <dd className="text-xl font-extrabold text-teal">{n}</dd>
          <dt className="text-[11px] font-semibold text-muted">{l}</dt>
          {sub && <div className="text-[10px] text-salmon-700">{sub}</div>}
        </div>
      ))}
    </dl>
  );
}

/** One intern's days, newest first on phones would be odd for a month: keep calendar order. */
export function TabelHari({ hari: list, namaShift }: { hari: HariRekap[]; namaShift: Record<string, string> }) {
  const tampil = list.filter((h) => h.status !== "nanti" && !(h.status === "libur" && !h.row));
  if (!tampil.length) return <p className="text-sm text-muted">Belum ada data di periode ini.</p>;
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="px-1 py-2 font-semibold">Tanggal</th>
            <th className="hidden px-1 py-2 font-semibold sm:table-cell">Shift</th>
            <th className="px-1 py-2 font-semibold">Masuk</th>
            <th className="px-1 py-2 font-semibold">Pulang</th>
            <th className="px-1 py-2 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {tampil.map(({ tanggal, row, status }) => (
            <tr key={tanggal} className="border-t border-teal-50 align-top">
              <td className="whitespace-nowrap px-1 py-2">
                <span className="font-semibold">{hari(tanggal).slice(0, 3)}</span> {tanggalPendek(tanggal)}
                {row?.shift && <div className="text-[11px] text-muted sm:hidden">{namaShift[row.shift] ?? row.shift}</div>}
              </td>
              <td className="hidden px-1 py-2 sm:table-cell">{row?.shift ? namaShift[row.shift] ?? row.shift : "–"}</td>
              <td className="whitespace-nowrap px-1 py-2">
                {row?.masuk_pada ? <>{jamWib(row.masuk_pada)}<TandaOffline r={row} jenis="masuk" /></> : "–"}
                {row && row.terlambat_menit > 0 && <div className="text-[11px] text-salmon-700" title="terlambat">+{menitPendek(row.terlambat_menit)}</div>}
              </td>
              <td className="whitespace-nowrap px-1 py-2">
                {row?.pulang_pada ? <>{jamWib(row.pulang_pada)}<TandaOffline r={row} jenis="pulang" /></> : "–"}
                {row && row.pulang_cepat_menit > 0 && <div className="text-[11px] text-salmon-700" title="pulang lebih awal">−{menitPendek(row.pulang_cepat_menit)}</div>}
              </td>
              <td className="px-1 py-2">
                <ChipStatus s={status} kecil />
                {row?.dikoreksi && <span className="ml-1 text-[11px] text-muted">dikoreksi</span>}
                {row?.keterangan && row.status !== "hadir" && <div className="mt-0.5 text-[11px] text-muted">{row.keterangan}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const LABEL_JENIS: Record<Pengajuan["jenis"], string> = { koreksi: "Koreksi jam", izin: "Izin", sakit: "Sakit" };

export function RincianPengajuan({ p, nama, namaShift }: { p: Pengajuan; nama?: string; namaShift: Record<string, string> }) {
  const warna = p.status === "menunggu" ? "bg-cream text-muted" : p.status === "disetujui" ? "bg-mint text-teal-700" : "bg-blush text-salmon-700";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {nama && <span className="font-bold">{nama}</span>}
        <span className="chip bg-teal-50 px-2 py-0.5 text-[11px] text-teal">{LABEL_JENIS[p.jenis]}</span>
        <span className={`chip px-2 py-0.5 text-[11px] ${warna}`}>{p.status}</span>
      </div>
      <p className="mt-1 text-sm">
        {hari(p.tanggal)}, {tanggalPanjang(p.tanggal)}
        {p.jenis === "koreksi" && (
          <> · {namaShift[p.shift] ?? p.shift}{p.masuk_jam && ` · masuk ${p.masuk_jam.replace(":", ".")}`}{p.pulang_jam && ` · pulang ${p.pulang_jam.replace(":", ".")}`}</>
        )}
      </p>
      <p className="text-sm text-muted">“{p.alasan}”</p>
      {p.catatan && <p className="text-xs text-muted">Catatan: {p.catatan}</p>}
    </div>
  );
}
