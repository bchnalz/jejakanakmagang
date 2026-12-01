"use client";
import Link from "next/link";

export function PrintToolbar({ ukuran, base }: { ukuran: string; base: string }) {
  return (
    <div className="sticky top-[env(safe-area-inset-top)] z-10 flex flex-wrap items-center justify-center gap-2 bg-teal px-4 py-3 text-white print:hidden">
      <span className="text-sm font-semibold">Ukuran kertas:</span>
      {["B5", "A4"].map((u) => (
        <Link key={u} href={`${base}?ukuran=${u}`} replace className={`chip px-3 py-1.5 text-xs ${u === ukuran ? "bg-salmon text-ink" : "bg-white/15 text-white"}`}>
          {u}
        </Link>
      ))}
      <button onClick={() => window.print()} className="btn-accent ml-2 py-2">Cetak / Simpan PDF</button>
    </div>
  );
}
