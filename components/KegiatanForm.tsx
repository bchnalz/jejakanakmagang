"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { compressImage } from "@/lib/image";
import { mondayOf } from "@/lib/week";
import { ambilAntrean, hapusAntrean, idBaru, kirimKunci, simpanAntrean, type EntriAntre, type FotoAntre } from "@/lib/antrean-core";
import { hangatkan, hariIniLokal, kabariAntrean, mintaKirimLatar, mintaPenyimpananTetap, waktuTersimpan } from "@/lib/offline-client";

type FotoLama = { id: string; keterangan: string };
type Awal = {
  id?: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan: string;
  kategori: string;
  uraian: string;
  diubah_pada?: string;
  fotos: FotoLama[];
};

const MAX_FOTO = 4;
const KATEGORI = ["Praktik", "Belajar", "Rapat", "Administrasi", "Lapangan", "Lainnya"];
const DRAFT_KEY = "jam_draft_kegiatan";
const MAX_RUANGAN = 60;
const MAX_URAIAN = 5000;

// Every save goes through the queue on this phone (lib/antrean-core.js): it is
// stored first and then sent. With signal that takes the same few seconds as
// before; without signal the entry waits as "Menunggu dikirim" on Beranda and
// is sent automatically later, photos included.
export function KegiatanForm({ awal, monday, saran = [], pemilik }: { awal: Awal; monday: string; saran?: string[]; pemilik: string }) {
  const router = useRouter();
  const isNew = !awal.id;
  const [f, setF] = useState(awal);
  const [fotoLama, setFotoLama] = useState<FotoLama[]>(awal.fotos);
  const [baru, setBaru] = useState<FotoAntre[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  // Copy check: the description it warned about, and the one the intern chose to keep anyway.
  const [mirip, setMirip] = useState<{ persen: number } | null>(null);
  const tetapSimpan = useRef<string | null>(null);
  const antre = useRef<EntriAntre | null>(null);
  const key = useRef<string | null>(awal.id ?? null);

  // Pick up where the intern left off: an entry still in the queue on this
  // phone, else (new entries) the unsent draft of the form itself.
  useEffect(() => {
    let batal = false;
    const q = new URLSearchParams(window.location.search);
    const k = isNew ? q.get("antrean") : awal.id!;
    (async () => {
      const e = k && typeof indexedDB !== "undefined" ? await ambilAntrean(k).catch(() => undefined) : undefined;
      if (batal) return;
      if (e && e.pemilik === pemilik) {
        antre.current = e;
        key.current = e.key;
        if (!e.tersimpan) {
          setF((x) => ({ ...x, ...e.data }));
          setBaru(e.fotos);
          setInfo(e.status === "konflik" ? e.pesan || "Perubahan ini bentrok dengan versi di server." : "Ini versi yang belum terkirim dari HP ini.");
        } else if (e.fotos.length) {
          setInfo(`${e.fotos.length} foto kegiatan ini masih menunggu diunggah.`);
        }
        return;
      }
      if (!isNew) return;
      // A saved copy of this page shown offline may carry an old date.
      if (waktuTersimpan() !== null) {
        const t = q.get("tanggal");
        setF((x) => ({ ...x, tanggal: t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : hariIniLokal() }));
      }
      try {
        const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
        if (d?.uraian && d.tanggal === (q.get("tanggal") ?? awal.tanggal)) setF((x) => ({ ...x, ...d }));
      } catch {}
    })();
    return () => {
      batal = true;
    };
  }, [isNew, awal.id, awal.tanggal, pemilik]);

  useEffect(() => {
    if (!isNew) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ tanggal: f.tanggal, jam_mulai: f.jam_mulai, jam_selesai: f.jam_selesai, ruangan: f.ruangan, kategori: f.kategori, uraian: f.uraian }));
    } catch {}
  }, [isNew, f]);

  const previews = useMemo(() => baru.map((b) => URL.createObjectURL(b.blob)), [baru]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const sisa = MAX_FOTO - fotoLama.length - baru.length;
  const ruanganNow = f.ruangan.trim().toLowerCase();
  const chipRuangan = saran.filter((r) => r.toLowerCase() !== ruanganNow).slice(0, 4);

  const set = (k: keyof Awal) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  async function tambahFoto(files: File[]) {
    setError("");
    setBusy("Memproses foto…");
    try {
      // Shrunk right away, so a queued entry keeps small photos on the phone.
      const hasil: FotoAntre[] = [];
      for (const file of files) hasil.push({ id: idBaru(), blob: await compressImage(file) });
      setBaru((x) => [...x, ...hasil].slice(0, MAX_FOTO - fotoLama.length));
    } catch {
      setError("Foto ini tidak bisa dibaca. Coba pilih foto lain.");
    }
    setBusy("");
  }

  const keBeranda = (m: string) => {
    router.push(`/beranda?minggu=${m}`);
    router.refresh();
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const data = {
      tanggal: f.tanggal,
      jam_mulai: f.jam_mulai,
      jam_selesai: f.jam_selesai,
      ruangan: f.ruangan,
      kategori: f.kategori,
      uraian: f.uraian,
    };
    // The server checks these too; checked here so an entry made offline is
    // not stuck in the queue with a mistake nobody sees until later.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal)) return setError("Tanggal tidak valid");
    if (!data.uraian.trim()) return setError("Uraian kegiatan wajib diisi");
    if (data.uraian.trim().length > MAX_URAIAN) return setError(`Uraian terlalu panjang (maks. ${MAX_URAIAN} huruf)`);

    // Copied from another intern? Asked only with signal and never blocks: the intern
    // may keep it (shared meetings are alike); mentors see the mark in Pantau.
    setMirip(null);
    if (navigator.onLine && tetapSimpan.current !== data.uraian.trim()) {
      setBusy("Memeriksa uraian…");
      const hasil = await cekSalinan(data.tanggal, data.uraian, awal.id);
      if (hasil?.mirip) {
        setBusy("");
        setMirip({ persen: hasil.persen });
        return;
      }
    }

    setBusy("Menyimpan kegiatan…");
    const lama = antre.current;
    const k = key.current ?? idBaru();
    key.current = k;
    // An entry already saved whose photos are still uploading: this becomes an
    // edit of it, keeping the photos that still wait.
    const lanjutan = lama?.tersimpan;
    const entry: EntriAntre = {
      key: k,
      op: isNew && !lanjutan ? "baru" : "ubah",
      pemilik,
      data,
      base: lanjutan ? lama!.diubahServer || "" : lama?.base ?? awal.diubah_pada ?? "",
      timpa: lama?.timpa,
      fotos: lanjutan ? [...lama!.fotos, ...baru] : baru,
      fotoLama: fotoLama.length,
      status: "menunggu",
      percobaan: 0,
      berikutnya: 0,
      dibuat: lama?.dibuat ?? Date.now(),
    };
    try {
      await simpanAntrean(entry);
    } catch {
      setBusy("");
      return setError("Tidak bisa menyimpan di HP ini (memori penuh atau mode penyamaran). Coba lagi saat online.");
    }
    antre.current = entry;
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    mintaPenyimpananTetap();
    kabariAntrean();
    const m = mondayOf(data.tanggal);

    if (!navigator.onLine) {
      mintaKirimLatar();
      return keBeranda(m);
    }
    const hasil = await kirimKunci(k, { onLangkah: setBusy });
    kabariAntrean();
    if (hasil === "terkirim") {
      hangatkan(true);
      return keBeranda(m);
    }
    if (hasil === "menunggu") {
      // Signal dropped on the way: it waits on Beranda and goes out later.
      mintaKirimLatar();
      return keBeranda(m);
    }
    const sekarang = await ambilAntrean(k).catch(() => undefined);
    antre.current = sekarang ?? null;
    setError(
      sekarang?.status === "konflik"
        ? sekarang.terhapus
          ? `${sekarang.pesan} Buka Beranda, lalu ketuk "Simpan sebagai kegiatan baru".`
          : `${sekarang.pesan} Buka Beranda untuk memilih versi yang dipakai.`
        : sekarang?.pesan || "Gagal menyimpan",
    );
    setBusy("");
  }

  async function hapusFoto(id: string) {
    if (!confirm("Hapus foto ini?")) return;
    try {
      const r = await fetch(`/api/foto/${id}`, { method: "DELETE" });
      if (r.ok) setFotoLama((x) => x.filter((p) => p.id !== id));
      else setError((await r.json().catch(() => ({}))).error ?? "Gagal menghapus foto");
    } catch {
      setError("Menghapus foto perlu internet. Coba lagi saat online.");
    }
  }

  async function hapusKegiatan() {
    if (!confirm("Hapus kegiatan ini beserta fotonya?")) return;
    setBusy("Menghapus…");
    try {
      const r = await fetch(`/api/kegiatan/${awal.id}`, { method: "DELETE" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Gagal menghapus");
      await hapusAntrean(awal.id!).catch(() => {});
      kabariAntrean();
      keBeranda(monday);
    } catch (err) {
      setError(navigator.onLine ? (err as Error).message : "Menghapus kegiatan perlu internet. Coba lagi saat online.");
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
            <div key={baru[i]?.id ?? src} className="animate-dissolve relative aspect-square overflow-hidden rounded-xl bg-mint-50">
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
                  e.target.value = "";
                  if (files.length) tambahFoto(files);
                }}
              />
            </label>
          )}
        </div>
        <p className="text-xs text-muted">Maksimal {MAX_FOTO} foto. Foto diperkecil otomatis. Tanpa sinyal pun bisa: foto ikut terkirim nanti.</p>
      </div>

      {mirip && (
        <div role="alert" className="animate-dissolve rounded-xl border border-salmon-600/40 bg-[#fff4e5] px-4 py-3 text-sm text-ink">
          <p className="font-bold">Uraian ini mirip dengan laporan anak magang lain ({mirip.persen}% sama).</p>
          <p className="mt-1">Laporan magang adalah catatan kegiatanmu sendiri. Tulis dengan kata-katamu: apa yang kamu kerjakan, alatnya, dan hasilnya. Pembimbing dapat melihat tanda kemiripan ini.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary px-4 py-2 text-sm"
              onClick={() => {
                setMirip(null);
                document.getElementById("uraian")?.focus();
              }}
            >
              Ubah dulu
            </button>
            <button
              type="button"
              className="btn-ghost px-4 py-2 text-sm"
              onClick={(e) => {
                tetapSimpan.current = f.uraian.trim();
                setMirip(null);
                e.currentTarget.closest("form")?.requestSubmit();
              }}
            >
              Tetap simpan
            </button>
          </div>
        </div>
      )}
      {info && !error && <p role="status" className="animate-dissolve rounded-xl bg-mint-50 px-4 py-3 text-sm font-medium text-teal-700">{info}</p>}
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

/** Asks the server whether this description looks copied (max. 5 s; on any problem: not checked). */
async function cekSalinan(tanggal: string, uraian: string, id?: string): Promise<{ mirip: boolean; persen: number } | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch("/api/kegiatan/mirip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tanggal, uraian, id }),
      signal: ctl.signal,
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
