"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { JENIS, KATEGORI_KARYA } from "@/lib/pustaka";

/** Search box, type chips and category/cohort pickers. State lives in the URL, so results can be shared. */
export function PustakaFilter({ angkatan }: { angkatan: string[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  const first = useRef(true);

  function go(patch: Record<string, string>) {
    const next = new URLSearchParams(sp.toString());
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
          placeholder="Cari judul, isi, atau nama pembuat"
          aria-label="Cari karya"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          enterKeyHint="search"
        />
      </div>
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
      </div>
    </div>
  );
}
