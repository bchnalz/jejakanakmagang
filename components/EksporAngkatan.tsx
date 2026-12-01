"use client";
import { useState } from "react";

/** Mentors/admins: pick a cohort and period, then open one printable document (→ PDF) for all of them. */
export function EksporAngkatan({ angkatan, punyaBimbingan, minggu, bulan }: { angkatan: string[]; punyaBimbingan: boolean; minggu: string; bulan: string }) {
  const [f, setF] = useState({ angkatan: angkatan[0] ?? "", periode: "minggu", tanggal: minggu, bulan, bimbingan: false, foto: false });
  const q = new URLSearchParams({
    ...(f.angkatan ? { angkatan: f.angkatan } : {}),
    periode: f.periode,
    ...(f.periode === "bulan" ? { bulan: f.bulan } : { tanggal: f.tanggal }),
    ...(f.bimbingan ? { bimbingan: "1" } : {}),
    foto: f.foto ? "1" : "0",
  });
  return (
    <section className="card mt-6 p-5 lg:p-6">
      <h2 className="font-bold text-teal">Ekspor laporan angkatan</h2>
      <p className="mt-1 text-sm text-muted">Satu berkas berisi rekap dan laporan setiap anak magang (tiap anak mulai di halaman baru). Simpan sebagai PDF dari jendela cetak.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="ea-angkatan">Angkatan</label>
          <select id="ea-angkatan" className="field" value={f.angkatan} onChange={(e) => setF({ ...f, angkatan: e.target.value })}>
            {angkatan.map((a) => <option key={a} value={a}>Angkatan {a}</option>)}
            <option value="">Semua angkatan</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ea-periode">Periode</label>
          <select id="ea-periode" className="field" value={f.periode} onChange={(e) => setF({ ...f, periode: e.target.value })}>
            <option value="minggu">Mingguan</option>
            <option value="bulan">Bulanan</option>
          </select>
        </div>
        <div>
          {f.periode === "bulan" ? (
            <>
              <label className="label" htmlFor="ea-bulan">Bulan</label>
              <input id="ea-bulan" type="month" className="field" value={f.bulan} onChange={(e) => e.target.value && setF({ ...f, bulan: e.target.value })} />
            </>
          ) : (
            <>
              <label className="label" htmlFor="ea-tanggal">Minggu yang memuat tanggal</label>
              <input id="ea-tanggal" type="date" className="field" value={f.tanggal} onChange={(e) => e.target.value && setF({ ...f, tanggal: e.target.value })} />
            </>
          )}
        </div>
        <div className="space-y-2 self-end pb-1 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={f.foto} onChange={(e) => setF({ ...f, foto: e.target.checked })} /> Sertakan foto</label>
          {punyaBimbingan && (
            <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={f.bimbingan} onChange={(e) => setF({ ...f, bimbingan: e.target.checked })} /> Hanya bimbingan saya</label>
          )}
        </div>
      </div>
      <a href={`/cetak/angkatan?${q}`} target="_blank" rel="noopener" className="btn-accent mt-4 w-full sm:w-auto">Buka laporan angkatan</a>
    </section>
  );
}
