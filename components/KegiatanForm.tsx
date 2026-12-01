"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { compressImage } from "@/lib/image";

type FotoLama = { id: string; keterangan: string };
type Awal = {
  id?: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan: string;
  kategori: string;
  uraian: string;
  fotos: FotoLama[];
};

const MAX_FOTO = 4;
const KATEGORI = ["Praktik", "Belajar", "Rapat", "Administrasi", "Lapangan", "Lainnya"];
const DRAFT_KEY = "jam_draft_kegiatan";
const MAX_RUANGAN = 60;

export function KegiatanForm({ awal, monday, saran = [] }: { awal: Awal; monday: string; saran?: string[] }) {
  const router = useRouter();
  const isNew = !awal.id;
  const [f, setF] = useState(awal);
  const [fotoLama, setFotoLama] = useState<FotoLama[]>(awal.fotos);
  const [baru, setBaru] = useState<File[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  // Restore an unsent draft (e.g. after losing signal) for new entries.
  useEffect(() => {
    if (!isNew) return;
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
      if (d?.uraian && d.tanggal === awal.tanggal) setF((x) => ({ ...x, ...d }));
    } catch {}
  }, [isNew, awal.tanggal]);

  useEffect(() => {
    if (!isNew) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ tanggal: f.tanggal, jam_mulai: f.jam_mulai, jam_selesai: f.jam_selesai, ruangan: f.ruangan, kategori: f.kategori, uraian: f.uraian }));
    } catch {}
  }, [isNew, f]);

  const previews = useMemo(() => baru.map((b) => URL.createObjectURL(b)), [baru]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const sisa = MAX_FOTO - fotoLama.length - baru.length;
  const ruanganNow = f.ruangan.trim().toLowerCase();
  const chipRuangan = saran.filter((r) => r.toLowerCase() !== ruanganNow).slice(0, 4);

  const set = (k: keyof Awal) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy("Menyimpan kegiatan…");
    try {
      const r = await fetch(isNew ? "/api/kegiatan" : `/api/kegiatan/${awal.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Gagal menyimpan");
      const id = j.kegiatan.id as string;
      for (let i = 0; i < baru.length; i++) {
        setBusy(`Mengunggah foto ${i + 1} dari ${baru.length}…`);
        const blob = await compressImage(baru[i]);
        const fd = new FormData();
        fd.append("kegiatan_id", id);
        fd.append("file", blob, `foto-${i + 1}.jpg`);
        const u = await fetch("/api/foto", { method: "POST", body: fd });
        if (!u.ok) throw new Error((await u.json().catch(() => ({}))).error ?? "Gagal mengunggah foto");
      }
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      router.push(`/beranda?minggu=${monday}`);
      router.refresh();
    } catch (err) {
      setError(navigator.onLine ? (err as Error).message : "Tidak ada internet. Isianmu tersimpan di HP ini; coba simpan lagi saat online.");
      setBusy("");
    }
  }

  async function hapusFoto(id: string) {
    if (!confirm("Hapus foto ini?")) return;
    const r = await fetch(`/api/foto/${id}`, { method: "DELETE" });
    if (r.ok) setFotoLama((x) => x.filter((p) => p.id !== id));
  }

  async function hapusKegiatan() {
    if (!confirm("Hapus kegiatan ini beserta fotonya?")) return;
    setBusy("Menghapus…");
    const r = await fetch(`/api/kegiatan/${awal.id}`, { method: "DELETE" });
    if (r.ok) {
      router.push(`/beranda?minggu=${monday}`);
      router.refresh();
    } else {
      setError("Gagal menghapus");
      setBusy("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6 lg:space-y-0">
      <div className={`card space-y-5 p-5 lg:p-6 busy-dim ${busy ? "is-busy" : ""}`}>
        <div>
          <label className="label" htmlFor="tanggal">Tanggal</label>
          <input id="tanggal" type="date" className="field" value={f.tanggal} onChange={set("tanggal")} required />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="min-w-0">
            <label className="label" htmlFor="jam_mulai">Jam mulai</label>
            <input id="jam_mulai" type="time" className="field" value={f.jam_mulai} onChange={set("jam_mulai")} />
          </div>
          <div className="min-w-0">
            <label className="label" htmlFor="jam_selesai">Jam selesai</label>
            <input id="jam_selesai" type="time" className="field" value={f.jam_selesai} onChange={set("jam_selesai")} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ruangan">Ruangan</label>
          <input
            id="ruangan"
            className="field"
            list={saran.length ? "saran-ruangan" : undefined}
            maxLength={MAX_RUANGAN}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            placeholder="Contoh: Lab Komputer 2"
            value={f.ruangan}
            onChange={set("ruangan")}
          />
          {saran.length > 0 && (
            <datalist id="saran-ruangan">
              {saran.map((r) => <option key={r} value={r} />)}
            </datalist>
          )}
          {chipRuangan.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted">Pernah dipakai:</span>
              {chipRuangan.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setF({ ...f, ruangan: r })}
                  className="chip max-w-full bg-teal-50 px-3 py-1.5 text-xs text-teal transition hover:bg-mint"
                >
                  <span className="truncate">{r}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <span className="label">Kategori (opsional)</span>
          <div className="flex flex-wrap gap-2">
            {KATEGORI.map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setF({ ...f, kategori: f.kategori === k ? "" : k })}
                className={`chip px-3 py-1.5 text-xs transition ${f.kategori === k ? "bg-teal text-white" : "bg-teal-50 text-teal"}`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="uraian">Uraian kegiatan</label>
          <textarea
            id="uraian"
            className="field min-h-40 leading-relaxed lg:min-h-72"
            placeholder="Apa yang kamu kerjakan hari ini? Tulis sepanjang yang kamu perlu."
            value={f.uraian}
            onChange={set("uraian")}
            required
          />
        </div>
      </div>

      <div className="space-y-4 lg:sticky lg:top-10">
      <div className="card space-y-3 p-5 lg:p-6">
        <div className="flex items-center justify-between">
          <span className="label mb-0">Foto kegiatan</span>
          <span className="text-xs text-muted">{fotoLama.length + baru.length}/{MAX_FOTO}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 lg:grid-cols-2">
          {fotoLama.map((p) => (
            <div key={p.id} className="animate-dissolve relative aspect-square overflow-hidden rounded-xl bg-mint-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/foto/${p.id}`} alt="" className="size-full object-cover" />
              <button type="button" onClick={() => hapusFoto(p.id)} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-teal/85 text-white" aria-label="Hapus foto"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </div>
          ))}
          {previews.map((src, i) => (
            <div key={src} className="animate-dissolve relative aspect-square overflow-hidden rounded-xl bg-mint-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="size-full object-cover" />
              <button type="button" onClick={() => setBaru((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-teal/85 text-white" aria-label="Batalkan foto"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </div>
          ))}
          {sisa > 0 && (
            <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-teal/25 text-center text-teal transition hover:bg-mint-50 focus-within:border-salmon-600 focus-within:bg-mint-50">
              <span className="grid justify-items-center gap-0.5"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span className="text-[10px] font-semibold">Foto</span></span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []).slice(0, sisa);
                  setBaru((x) => [...x, ...files]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        <p className="text-xs text-muted">Maksimal {MAX_FOTO} foto. Foto diperkecil otomatis sebelum diunggah.</p>
      </div>

      {error && <p role="alert" className="animate-dissolve rounded-xl bg-blush px-4 py-3 text-sm font-medium text-teal-700">{error}</p>}

      <div className="flex gap-2">
        {!isNew && (
          <button type="button" className="btn-danger" onClick={hapusKegiatan} disabled={!!busy}>Hapus</button>
        )}
        <button className="btn-primary flex-1" disabled={!!busy} aria-live="polite">
          <span key={busy || "idle"} className="animate-dissolve">{busy || "Simpan"}</span>
        </button>
      </div>
      </div>
    </form>
  );
}
