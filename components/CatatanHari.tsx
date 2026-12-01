"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export type CatatanItem = {
  id: string;
  jenis: "catatan" | "dibaca";
  isi: string;
  penulis_id: string;
  penulis_nama: string;
  dibuat_pada: string;
};

const MAX = 500;

function waktu(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

/**
 * Mentor notes and "sudah dibaca" marks under one day. Interns only read them;
 * mentors and admins (bisaTulis) can mark the day as read and write a short note.
 */
export function CatatanHari({
  magangId,
  tanggal,
  items,
  viewerId,
  viewerAdmin,
  bisaTulis,
}: {
  magangId: string;
  tanggal: string;
  items: CatatanItem[];
  viewerId: string;
  viewerAdmin: boolean;
  bisaTulis: boolean;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [isi, setIsi] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const tanda = items.filter((c) => c.jenis === "dibaca");
  const catatan = items.filter((c) => c.jenis === "catatan");
  const sayaBaca = tanda.some((c) => c.penulis_id === viewerId);
  if (!bisaTulis && !items.length) return null;

  async function kirim(body: Record<string, string>, kunci: string) {
    setBusy(kunci);
    setErr("");
    const r = await fetch("/api/catatan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ magang_id: magangId, tanggal, ...body }),
    }).catch(() => null);
    setBusy("");
    if (!r?.ok) {
      setErr((await r?.json().catch(() => ({})))?.error ?? "Gagal menyimpan. Coba lagi.");
      return false;
    }
    router.refresh();
    return true;
  }

  async function hapus(id: string) {
    if (!confirm("Hapus catatan ini?")) return;
    setBusy(id);
    const r = await fetch(`/api/catatan/${id}`, { method: "DELETE" }).catch(() => null);
    setBusy("");
    if (r?.ok) router.refresh();
    else setErr("Gagal menghapus.");
  }

  return (
    <div className="mt-3 space-y-2 border-t border-teal/10 pt-3">
      {tanda.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-teal-700">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          <span>Sudah dibaca {tanda.map((c) => c.penulis_nama.split(" ")[0]).join(", ")}</span>
        </p>
      )}

      {catatan.length > 0 && (
        <ul className="space-y-2">
          {catatan.map((c) => (
            <li key={c.id} className="rounded-xl border-l-4 border-salmon bg-cream px-3 py-2">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-bold text-teal">Catatan {c.penulis_nama.split(" ")[0]}</span>
                <span className="flex shrink-0 items-center gap-2 text-muted">
                  {waktu(c.dibuat_pada)}
                  {bisaTulis && (c.penulis_id === viewerId || viewerAdmin) && (
                    <button type="button" onClick={() => hapus(c.id)} disabled={busy === c.id} className="font-semibold text-salmon-700 disabled:opacity-50">
                      Hapus
                    </button>
                  )}
                </span>
              </div>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">{c.isi}</p>
            </li>
          ))}
        </ul>
      )}

      {bisaTulis && (
        <>
          {!buka ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => kirim({ jenis: "dibaca" }, "dibaca")}
                disabled={busy === "dibaca"}
                aria-pressed={sayaBaca}
                className={`chip px-3 py-1.5 transition disabled:opacity-60 ${sayaBaca ? "bg-teal text-white" : "bg-white text-teal ring-1 ring-teal/20 hover:bg-mint-50"}`}
              >
                {sayaBaca ? "✓ Sudah dibaca" : "Tandai sudah dibaca"}
              </button>
              <button type="button" onClick={() => setBuka(true)} className="chip bg-white px-3 py-1.5 text-teal ring-1 ring-teal/20 hover:bg-mint-50">
                + Tulis catatan
              </button>
            </div>
          ) : (
            <form
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await kirim({ jenis: "catatan", isi }, "catatan")) {
                  setIsi("");
                  setBuka(false);
                }
              }}
            >
              <label className="sr-only" htmlFor={`catatan-${tanggal}`}>Catatan untuk hari ini</label>
              <textarea
                id={`catatan-${tanggal}`}
                value={isi}
                onChange={(e) => setIsi(e.target.value.slice(0, MAX))}
                rows={3}
                maxLength={MAX}
                autoFocus
                placeholder="Tulis masukan singkat untuk anak magang…"
                className="field text-sm"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{isi.length}/{MAX} · anak magang akan diberi tahu</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => { setBuka(false); setIsi(""); setErr(""); }} className="btn-ghost px-3 py-1.5 text-sm">Batal</button>
                  <button disabled={!isi.trim() || busy === "catatan"} className="btn-primary px-4 py-1.5 text-sm disabled:opacity-50">
                    {busy === "catatan" ? "Mengirim…" : "Kirim"}
                  </button>
                </span>
              </div>
            </form>
          )}
          {err && <p className="text-xs font-semibold text-salmon-700" role="alert">{err}</p>}
        </>
      )}
    </div>
  );
}
