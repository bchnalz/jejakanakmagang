"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Masalah = { baris: number; kolom: string; nilai: string; alasan: string };
type Laporan = {
  tabel: string; pada: string; sheets: number; disalin: number; neon: number;
  dilewati: Masalah[]; dikosongkan: Masalah[]; duplikat: string[]; cocok: boolean;
};
export type BarisStatus = { tabel: string; mode: "sheets" | "kunci" | "neon"; tulis_balik: boolean; laporan: Laporan | null };

const NAMA: Record<string, string> = {
  users: "Pengguna", kegiatan: "Kegiatan", foto: "Foto kegiatan", catatan: "Catatan pembimbing", chat: "Chat",
  stiker: "Stiker", notif: "Langganan notifikasi", pengaturan: "Pengaturan", karya: "Perpustakaan", karya_gambar: "Gambar karya",
};
const MODE: Record<string, string> = { sheets: "Sheets", kunci: "Sedang dipindah", neon: "Neon" };

/** Admin › Migrasi: copy from Sheets, move everything to Neon, or go back. */
export function PanelMigrasi({ status }: { status: BarisStatus[] }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState("");
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [yatim, setYatim] = useState<{ apa: string; jumlah: number }[]>([]);
  const [yakin, setYakin] = useState("");
  const [paksa, setPaksa] = useState(false);

  const semuaNeon = status.every((s) => s.mode === "neon");
  const adaNeon = status.some((s) => s.mode === "neon");
  const tulisBalik = status.some((s) => s.mode === "neon" && s.tulis_balik);
  const masalah = status.flatMap((s) => (s.laporan?.dilewati ?? []).map((m) => ({ ...m, tabel: s.tabel })));

  async function jalankan(aksi: string, extra: Record<string, unknown> = {}) {
    if (sibuk) return;
    setSibuk(aksi);
    setPesan(null);
    setYakin("");
    try {
      const r = await fetch("/api/admin/migrasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi, ...extra }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setPesan({ ok: false, teks: j.error ?? "Gagal" });
      else {
        if (j.yatim) setYatim(j.yatim);
        const teks =
          j.pesan ??
          (aksi === "uji" ? "Salin uji selesai. Aplikasi tetap memakai Sheets. Periksa angka di tabel." :
           aksi === "samakan" ? "Sheets sudah disamakan dengan Neon." :
           aksi === "kembali" ? "Aplikasi kembali memakai Sheets." : "Tersimpan.");
        setPesan({ ok: j.ok !== false, teks });
      }
    } catch {
      setPesan({ ok: false, teks: "Koneksi terputus. Muat ulang halaman untuk melihat status terakhir." });
    } finally {
      setSibuk("");
      router.refresh();
    }
  }

  const dua = (aksi: string, label: string, kelas: string, extra?: Record<string, unknown>) => (
    <button
      className={`${kelas} py-2`}
      disabled={!!sibuk}
      onClick={() => (yakin === aksi ? jalankan(aksi, extra) : setYakin(aksi))}
    >
      {sibuk === aksi ? "Sedang berjalan…" : yakin === aksi ? "Yakin? Klik sekali lagi" : label}
    </button>
  );

  return (
    <div className="space-y-4 text-sm">
      <p>
        {semuaNeon
          ? "Semua data sudah memakai Neon."
          : adaNeon
            ? "Sebagian data sudah memakai Neon."
            : "Aplikasi masih memakai Google Sheets. Data di Sheets tidak pernah diubah oleh salin uji."}
        {adaNeon && (tulisBalik ? " Setiap perubahan juga disalin ke Sheets sebagai cadangan." : " Salinan ke Sheets sedang mati.")}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-ink/60">
            <tr><th className="py-1 pr-2">Data</th><th className="pr-2">Memakai</th><th className="pr-2 text-right">Sheets</th><th className="pr-2 text-right">Neon</th><th>Cek</th></tr>
          </thead>
          <tbody>
            {status.map((s) => {
              const l = s.laporan;
              return (
                <tr key={s.tabel} className="border-t border-ink/10">
                  <td className="py-1.5 pr-2">{NAMA[s.tabel] ?? s.tabel}</td>
                  <td className="pr-2">
                    <span className={`chip ${s.mode === "neon" ? "bg-mint" : s.mode === "kunci" ? "bg-salmon" : "bg-blush"}`}>{MODE[s.mode]}</span>
                  </td>
                  <td className="pr-2 text-right tabular-nums">{l ? l.sheets : "–"}</td>
                  <td className="pr-2 text-right tabular-nums">{l ? l.neon : "–"}</td>
                  <td>
                    {!l ? "belum disalin" : l.dilewati.length ? `${l.dilewati.length} nilai bermasalah` : l.duplikat.length ? `cocok, ${l.duplikat.length} id ganda` : "cocok"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-ink/60">Angka dari salinan terakhir. Baris kosong di Sheets tidak dihitung.</p>
      </div>

      {masalah.length > 0 && (
        <div className="rounded-xl bg-blush p-3 text-xs">
          <b>Nilai yang tidak bisa disalin</b> (perbaiki di Sheets lalu salin lagi, atau centang &quot;salin tanpa nilai ini&quot;):
          <ul className="mt-1 list-disc pl-4">
            {masalah.slice(0, 20).map((m, i) => (
              <li key={i}>{NAMA[m.tabel] ?? m.tabel}, baris {m.baris}, kolom {m.kolom}: &quot;{m.nilai}&quot; ({m.alasan})</li>
            ))}
          </ul>
          {masalah.length > 20 && <p className="mt-1">…dan {masalah.length - 20} lagi.</p>}
        </div>
      )}

      {yatim.length > 0 && (
        <p className="text-xs text-ink/70">
          Info (tidak menghalangi): {yatim.map((y) => `${y.jumlah} ${y.apa}`).join(", ")}. Data ini sudah begitu di Sheets dan tetap disalin.
        </p>
      )}

      {pesan && <p className={`rounded-xl p-3 ${pesan.ok ? "bg-mint" : "bg-blush"}`}>{pesan.teks}</p>}

      <div className="flex flex-col gap-2">
        {!semuaNeon && (
          <>
            {!adaNeon && (
              <button className="btn-ghost py-2" disabled={!!sibuk} onClick={() => jalankan("uji")}>
                {sibuk === "uji" ? "Menyalin…" : "Salin uji dari Sheets (aman, aplikasi tetap di Sheets)"}
              </button>
            )}
            {masalah.length > 0 && (
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={paksa} onChange={(e) => setPaksa(e.target.checked)} />
                Salin tanpa nilai bermasalah (nilai itu dikosongkan di Neon, tetap ada di Sheets)
              </label>
            )}
            {dua("pindah", "Pindahkan semua ke Neon", "btn-primary", { paksa })}
            <p className="text-xs text-ink/60">
              Simpan data ditahan sekitar 1 menit selama pemindahan. Kegiatan dan foto dari HP menunggu di antrean lalu terkirim sendiri.
              Kalau ada angka yang tidak cocok, pemindahan dibatalkan otomatis.
            </p>
          </>
        )}
        {adaNeon && (
          <>
            <button className="btn-ghost py-2" disabled={!!sibuk} onClick={() => jalankan("samakan")}>
              {sibuk === "samakan" ? "Menyalin ke Sheets…" : "Samakan Sheets dengan Neon sekarang"}
            </button>
            <button className="btn-ghost py-2" disabled={!!sibuk} onClick={() => jalankan("tulis_balik", { nyala: !tulisBalik })}>
              {tulisBalik ? "Matikan salinan otomatis ke Sheets" : "Nyalakan salinan otomatis ke Sheets"}
            </button>
            {dua("kembali", "Kembalikan ke Sheets", "btn-danger")}
            <p className="text-xs text-ink/60">Kembalikan menulis data terbaru dari Neon ke Sheets dulu, lalu aplikasi memakai Sheets lagi.</p>
          </>
        )}
      </div>
    </div>
  );
}
