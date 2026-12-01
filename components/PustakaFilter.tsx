"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { JENIS, KATEGORI_KARYA } from "@/lib/pustaka";
import { URUTAN } from "@/lib/cari";

/** Search box, type chips and category/cohort pickers. State lives in the URL, so results can be shared. */
export function PustakaFilter({ angkatan, adaKueri, placeholder = "Cari judul, isi, kategori, atau nama pembuat" }: { angkatan: string[]; adaKueri: boolean; placeholder?: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  const first = useRef(true);

  function go(patch: Record<string, string>) {
    // Read the live address, not the render's copy: a delayed search must not undo a reset.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    const s = next.toString();
    start(() => router.replace(s ? `${path}?${s}` : path, { scroll: false }));
  }

  // Search as you type, after a short pause.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => go({ q: q.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const jenis = sp.get("jenis") ?? "";
  const chip = (on: boolean) => `chip shrink-0 px-3.5 py-2 text-xs transition ${on ? "bg-teal text-white" : "bg-white text-teal shadow-sm hover:bg-mint"}`;

  return (
    <div className={`space-y-3 transition-opacity ${pending ? "opacity-70" : ""}`}>
      <div className="relative">
        <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search"
          className="field pl-11"
          placeholder={placeholder}
          aria-label="Cari karya"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          enterKeyHint="search"
          aria-describedby="cari-tips"
        />
      </div>
      <p id="cari-tips" className="-mt-1 px-1 text-[11px] text-muted">
        Tips: semua kata harus ada. Pakai &ldquo;tanda kutip&rdquo; untuk frasa, dan tanda minus untuk mengecualikan (contoh: figma -video).
      </p>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
        <button type="button" className={chip(!jenis)} onClick={() => go({ jenis: "" })}>Semua jenis</button>
        {JENIS.map((j) => (
          <button type="button" key={j.id} className={chip(jenis === j.id)} onClick={() => go({ jenis: jenis === j.id ? "" : j.id })} aria-pressed={jenis === j.id}>
            {j.label}
          </button>
        ))}
        <span className="mx-1 w-px shrink-0 bg-teal/10" aria-hidden="true" />
        <select
          aria-label="Kategori"
          className={`${chip(!!sp.get("kategori"))} appearance-none pr-3.5`}
          value={sp.get("kategori") ?? ""}
          onChange={(e) => go({ kategori: e.target.value })}
        >
          <option value="">Semua kategori</option>
          {KATEGORI_KARYA.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        {angkatan.length > 0 && (
          <select
            aria-label="Angkatan"
            className={`${chip(!!sp.get("angkatan"))} appearance-none pr-3.5`}
            value={sp.get("angkatan") ?? ""}
            onChange={(e) => go({ angkatan: e.target.value })}
          >
            <option value="">Semua angkatan</option>
            {angkatan.map((a) => <option key={a} value={a}>Angkatan {a}</option>)}
          </select>
        )}
        <select
          aria-label="Urutkan"
          className={`${chip(!!sp.get("urut"))} appearance-none pr-3.5`}
          value={sp.get("urut") ?? (adaKueri ? "cocok" : "baru")}
          onChange={(e) => go({ urut: e.target.value })}
        >
          {URUTAN.filter((u) => u.id !== "cocok" || adaKueri).map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
        </select>
        {(q || jenis || sp.get("kategori") || sp.get("angkatan") || sp.get("urut")) && (
          <button
            type="button"
            className="chip shrink-0 px-3.5 py-2 text-xs text-salmon-700 underline underline-offset-2"
            onClick={() => {
              setQ("");
              go({ q: "", jenis: "", kategori: "", angkatan: "", urut: "" });
            }}
          >
            Hapus saringan
          </button>
        )}
      </div>
    </div>
  );
}
