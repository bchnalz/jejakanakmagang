"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Nav = { prev: string; next: string; label: string };

/**
 * Toolbar above the printable report (hidden on paper). "Unduh PDF" opens the
 * browser's print window; choosing "Simpan sebagai PDF" there saves the file.
 * The page title becomes the suggested file name, and photos are loaded first.
 */
export function PrintToolbar({
  ukuran,
  basePath,
  query = {},
  foto,
  nav,
  alt,
  berkas,
  pilihanKertas = ["B5", "A4"],
}: {
  ukuran: string;
  /** Paper choices shown as chips; empty hides them (the report has a fixed paper). */
  pilihanKertas?: string[];
  basePath: string;
  query?: Record<string, string>;
  /** Show the photo toggle with this state; leave out to hide it. */
  foto?: boolean;
  nav?: Nav;
  /** Link to the other report kind, e.g. weekly → monthly. */
  alt?: { href: string; label: string };
  berkas: string;
}) {
  const [status, setStatus] = useState("");
  const href = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ ...query, ...patch });
    for (const [k, v] of [...q.entries()]) if (!v) q.delete(k);
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  useEffect(() => {
    const judul = document.title;
    const restore = () => (document.title = judul);
    window.addEventListener("afterprint", restore);
    return () => window.removeEventListener("afterprint", restore);
  }, []);

  async function unduh() {
    const imgs = [...document.querySelectorAll<HTMLImageElement>("img[data-cetak-foto]")];
    const belum = () => imgs.filter((i) => !i.complete).length;
    if (belum()) {
      // Photos come from Drive one by one; wait (max. 45 s) so none are blank on paper.
      const t0 = Date.now();
      while (belum() && Date.now() - t0 < 45000) {
        setStatus(`Menyiapkan foto ${imgs.length - belum()}/${imgs.length}…`);
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    setStatus("");
    document.title = berkas;
    window.print();
  }

  const chip = (on: boolean) => `chip px-3 py-1.5 text-xs ${on ? "bg-salmon text-ink" : "bg-white/15 text-white"}`;

  return (
    <div className="sticky top-[env(safe-area-inset-top)] z-10 bg-teal px-4 py-3 text-white print:hidden">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-4 gap-y-2">
        {nav && (
          <div className="flex items-center gap-1 rounded-full bg-white/10 p-0.5">
            <Link href={nav.prev} replace className="grid h-8 w-9 place-items-center rounded-full hover:bg-white/15" aria-label="Sebelumnya">‹</Link>
            <span className="px-1 text-xs font-semibold">{nav.label}</span>
            <Link href={nav.next} replace className="grid h-8 w-9 place-items-center rounded-full hover:bg-white/15" aria-label="Berikutnya">›</Link>
          </div>
        )}
        {pilihanKertas.length > 0 ? (
          <div className="flex items-center gap-1.5" role="group" aria-label="Ukuran kertas">
            <span className="text-xs font-semibold text-mint">Kertas</span>
            {pilihanKertas.map((u) => (
              <Link key={u} href={href({ ukuran: u })} replace className={chip(u === ukuran)} aria-current={u === ukuran ? "true" : undefined}>{u}</Link>
            ))}
          </div>
        ) : (
          <span className="text-xs font-semibold text-mint">Kertas {ukuran}</span>
        )}
        {foto !== undefined && (
          <div className="flex items-center gap-1.5" role="group" aria-label="Foto">
            <span className="text-xs font-semibold text-mint">Foto</span>
            <Link href={href({ foto: "1" })} replace className={chip(foto)}>Ikut</Link>
            <Link href={href({ foto: "0" })} replace className={chip(!foto)}>Tanpa</Link>
          </div>
        )}
        {alt && <Link href={alt.href} className="text-xs font-semibold text-mint underline underline-offset-2">{alt.label}</Link>}
        <button onClick={unduh} disabled={!!status} className="btn-accent py-2" aria-live="polite">{status || "Cetak / Unduh PDF"}</button>
      </div>
      <p className="mt-1.5 text-center text-[11px] text-mint/80">Untuk PDF: pilih &ldquo;Simpan sebagai PDF&rdquo; di jendela cetak, lalu Simpan.</p>
    </div>
  );
}
