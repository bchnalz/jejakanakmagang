import type { User } from "@/lib/db";
import type { HariRekap } from "@/lib/absensi/layanan";
import { jamWib } from "@/lib/absensi/jadwal";
import { LABEL_STATUS, menitTeks, type Jumlah } from "@/lib/absensi/rekap";
import { hari, tanggalPendek } from "@/lib/week";
import { Kop } from "./LaporanCetak";

const td = "border border-black px-1.5 py-1 align-top";
const th = "border border-black px-1.5 py-1 text-left";

/** Signature boxes: school instructor (left, name written by hand) and mentor (right). */
function Tanda({ pembimbing }: { pembimbing: string }) {
  return (
    <div className="mt-6 flex justify-between break-inside-avoid text-center text-[9pt]">
      {[
        ["Instruktur", ""],
        ["Pembimbing", pembimbing],
      ].map(([peran, nama]) => (
        <div key={peran} className="w-48">
          <div>Mengetahui,</div>
          <div>{peran}</div>
          <div className="h-16" />
          <div className="border-t border-black pt-1 font-semibold">{nama || "\u00a0"}</div>
        </div>
      ))}
    </div>
  );
}

function teksJumlah(j: Jumlah) {
  return `Hadir ${j.hadir} · Terlambat ${j.terlambat}${j.menitTerlambat ? ` (${menitTeks(j.menitTerlambat)})` : ""} · Izin ${j.izin} · Sakit ${j.sakit} · Alpa ${j.alpa} · Tidak absen pulang ${j.tanpaPulang}`;
}

/** One intern's attendance sheet for a week or a month (B5/A4, same markup as the PDF). */
export function AbsenCetak({ owner, pembimbing, instansi, judul, label, hari: list, jumlah, namaShift }: {
  owner: User; pembimbing: string; instansi: string; judul: string; label: string; hari: HariRekap[]; jumlah: Jumlah; namaShift: Record<string, string>;
}) {
  const tampil = list.filter((h) => h.status !== "nanti" && !(h.status === "libur" && !h.row));
  return (
    <section className="sheet mx-auto mt-6 bg-white shadow-lg print:mt-0">
      <Kop instansi={instansi} sub={judul} />
      <table className="mb-3 text-[9pt]">
        <tbody>
          {[["Nama", owner.nama], ["Sekolah", owner.sekolah], ["Jurusan", owner.jurusan], ["Periode", label]].map(([a, b]) => (
            <tr key={a}><td className="w-24 pr-2">{a}</td><td className="pr-1">:</td><td className="font-semibold">{b || "–"}</td></tr>
          ))}
        </tbody>
      </table>
      <table className="w-full border-collapse text-[9pt]">
        <thead>
          <tr className="bg-[#eef3f3]">
            <th className={`${th} w-[22%]`}>Hari / Tanggal</th>
            <th className={`${th} w-[11%]`}>Shift</th>
            <th className={`${th} w-[12%]`}>Masuk</th>
            <th className={`${th} w-[12%]`}>Pulang</th>
            <th className={th}>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {tampil.map(({ tanggal, row, status }) => {
            const ket = [
              LABEL_STATUS[status],
              row && row.terlambat_menit > 0 ? `terlambat ${menitTeks(row.terlambat_menit)}` : "",
              row && row.pulang_cepat_menit > 0 ? `pulang ${menitTeks(row.pulang_cepat_menit)} lebih awal` : "",
              row?.dikoreksi ? "dikoreksi" : "",
              row && row.status !== "hadir" && row.keterangan ? row.keterangan : "",
            ].filter(Boolean).join(", ");
            return (
              <tr key={tanggal} className="break-inside-avoid">
                <td className={td}>{hari(tanggal)}, {tanggalPendek(tanggal)}</td>
                <td className={td}>{row?.shift ? namaShift[row.shift] ?? row.shift : "–"}</td>
                <td className={td}>{jamWib(row?.masuk_pada) || "–"}</td>
                <td className={td}>{jamWib(row?.pulang_pada) || "–"}</td>
                <td className={td}>{ket}</td>
              </tr>
            );
          })}
          {!tampil.length && (
            <tr><td colSpan={5} className={`${td} italic text-neutral-500`}>Belum ada data</td></tr>
          )}
        </tbody>
      </table>
      <p className="mt-2 text-[8.5pt] text-neutral-600">{teksJumlah(jumlah)}</p>
      <Tanda pembimbing={pembimbing} />
    </section>
  );
}

/** Totals for many interns on one sheet. */
export function RekapCetak({ instansi, label, rows, nama }: { instansi: string; label: string; rows: { user: User; jumlah: Jumlah }[]; nama: Record<string, string> }) {
  return (
    <section className="sheet mx-auto mt-6 bg-white shadow-lg print:mt-0">
      <Kop instansi={instansi} sub="Rekap Absensi Anak Magang" />
      <p className="mb-2 text-[9pt]">Periode: <b>{label}</b></p>
      <table className="w-full border-collapse text-[9pt]">
        <thead>
          <tr className="bg-[#eef3f3]">
            <th className={`${th} w-6`}>No</th>
            <th className={th}>Nama</th>
            {["Hadir", "Terlambat", "Izin", "Sakit", "Alpa", "Tanpa pulang"].map((h) => <th key={h} className={`${th} text-center`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ user: u, jumlah: j }, i) => (
            <tr key={u.id} className="break-inside-avoid">
              <td className={td}>{i + 1}</td>
              <td className={td}>
                <div className="font-semibold">{u.nama}</div>
                <div className="text-[8pt] text-neutral-600">{[u.sekolah, u.pembimbing_id ? nama[u.pembimbing_id] : ""].filter(Boolean).join(" · ")}</div>
              </td>
              <td className={`${td} text-center`}>{j.hadir}</td>
              <td className={`${td} text-center`}>{j.terlambat}{j.menitTerlambat ? <div className="text-[8pt]">{menitTeks(j.menitTerlambat)}</div> : null}</td>
              <td className={`${td} text-center`}>{j.izin}</td>
              <td className={`${td} text-center`}>{j.sakit}</td>
              <td className={`${td} text-center`}>{j.alpa}</td>
              <td className={`${td} text-center`}>{j.tanpaPulang}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
