"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { compressImage } from "@/lib/image";
import { JENIS, KATEGORI_KARYA, MAX_ANGKATAN, MAX_GAMBAR, MAX_ISI, MAX_JUDUL, MAX_RINGKASAN, youtubeId, youtubeThumb, type Jenis } from "@/lib/pustaka";
import { JenisIcon } from "./KaryaKartu";

type GambarLama = { id: string };
export type AwalKarya = {
  id?: string;
  jenis: Jenis;
  judul: string;
  kategori: string;
  angkatan: string;
  ringkasan: string;
  isi: string;
  youtube: string;
  gambar: GambarLama[];
  status?: string;
  izin_publik?: boolean;
};

const DRAFT_KEY = "jam_draft_karya";

const PERNYATAAN = [
  {
    id: "asli",
    teks: "Ini karyaku sendiri, atau karya tim yang anggotanya sudah setuju dibagikan. Gambar, musik, atau tulisan milik orang lain yang kupakai sudah kucantumkan sumbernya dan boleh dipakai.",
  },
  {
    id: "privasi",
    teks: "Tidak ada wajah, nama, nomor HP, atau data pribadi orang lain, dan tidak ada data rahasia instansi, kecuali orangnya atau pembimbingku sudah mengizinkan.",
  },
  {
    id: "tampil",
    teks: "Aku setuju karya ini disimpan di Perpustakaan JAM, dilihat semua pengguna JAM termasuk anak magang angkatan berikutnya, dan dipakai sebagai bahan belajar.",
  },
] as const;

export function KaryaForm({ awal, staff, publik = false }: { awal: AwalKarya; staff: boolean; /** Public page switched on: ask the optional consent. */ publik?: boolean }) {
  const router = useRouter();
  const isNew = !awal.id;
  const [f, setF] = useState(awal);
  const [lama, setLama] = useState<GambarLama[]>(awal.gambar);
  const [baru, setBaru] = useState<File[]>([]);
  const [centang, setCentang] = useState<Record<string, boolean>>({});
  const [izinPublik, setIzinPublik] = useState(!!awal.izin_publik);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  // Keep an unsent new work on this phone (e.g. after losing signal).
  useEffect(() => {
    if (!isNew) return;
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
      if (d && (d.judul || d.isi)) setF((x) => ({ ...x, ...d, gambar: [] }));
    } catch {}
  }, [isNew]);
  useEffect(() => {
    if (!isNew) return;
    try {
      const { jenis, judul, kategori, angkatan, ringkasan, isi, youtube } = f;
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ jenis, judul, kategori, angkatan, ringkasan, isi, youtube }));
    } catch {}
  }, [isNew, f]);

  const previews = useMemo(() => baru.map((b) => URL.createObjectURL(b)), [baru]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const sisa = MAX_GAMBAR - lama.length - baru.length;
  const yt = f.youtube.trim() ? youtubeId(f.youtube) : null;
  const ytSalah = !!f.youtube.trim() && !yt;
  const semuaSetuju = PERNYATAAN.every((p) => centang[p.id]);
  const jumlahGambar = lama.length + baru.length;
  const kurang =
    !f.judul.trim()
      ? "Isi judul karya"
      : f.jenis === "tulisan" && !f.isi.trim()
        ? "Tulis isi tulisannya"
        : f.jenis === "video" && !yt
          ? "Tempel link YouTube"
          : f.jenis === "gambar" && !jumlahGambar
            ? "Tambahkan minimal satu gambar"
            : !semuaSetuju
              ? "Centang semua pernyataan izin dan privasi"
              : "";

  const set = (k: keyof AwalKarya) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (kurang) {
      setError(kurang);
      return;
    }
    setError("");
    setBusy(isNew ? "Mengirim karya…" : "Menyimpan…");
    try {
      const r = await fetch(isNew ? "/api/karya" : `/api/karya/${awal.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, gambar: undefined, setuju: semuaSetuju, ...(publik ? { izin_publik: izinPublik } : {}) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Gagal menyimpan");
      const id = j.karya.id as string;
      for (let i = 0; i < baru.length; i++) {
        setBusy(`Mengunggah gambar ${i + 1} dari ${baru.length}…`);
        const blob = await compressImage(baru[i], 2000, 0.85);
        const fd = new FormData();
        fd.append("file", blob, `gambar-${i + 1}.jpg`);
        const u = await fetch(`/api/karya/${id}/gambar`, { method: "POST", body: fd });
        if (!u.ok) throw new Error((await u.json().catch(() => ({}))).error ?? "Gagal mengunggah gambar");
      }
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      router.push(`/perpustakaan/${id}`);
      router.refresh();
    } catch (err) {
      setError(navigator.onLine ? (err as Error).message : "Tidak ada internet. Isianmu tersimpan di HP ini; coba kirim lagi saat online.");
      setBusy("");
    }
  }

  async function hapusGambar(id: string) {
    if (!confirm("Hapus gambar ini?")) return;
    const r = await fetch(`/api/karya-gambar/${id}`, { method: "DELETE" });
    if (r.ok) setLama((x) => x.filter((g) => g.id !== id));
  }

  const X = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;

  return (
    <form onSubmit={submit} noValidate className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0">
      <div className={`card space-y-5 p-5 lg:p-6 busy-dim ${busy ? "is-busy" : ""}`}>
        <fieldset>
          <legend className="label">Jenis karya</legend>
          <div className="grid grid-cols-3 gap-2">
            {JENIS.map((j) => (
              <label
                key={j.id}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-sm font-semibold transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-mint ${f.jenis === j.id ? "border-teal bg-mint-50 text-teal" : "border-teal/10 text-muted hover:border-teal/30"}`}
              >
                <input type="radio" name="jenis" value={j.id} checked={f.jenis === j.id} onChange={() => setF({ ...f, jenis: j.id })} className="sr-only" />
                <JenisIcon jenis={j.id} size={22} />
                {j.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="judul">Judul</label>
          <input id="judul" className="field" maxLength={MAX_JUDUL} value={f.judul} onChange={set("judul")} placeholder="Contoh: Cara membuat feed Instagram yang rapi" required />
        </div>

        <div>
          <label className="label" htmlFor="ringkasan">Ringkasan singkat (opsional)</label>
          <input id="ringkasan" className="field" maxLength={MAX_RINGKASAN} value={f.ringkasan} onChange={set("ringkasan")} placeholder="Satu kalimat: apa yang bisa dipelajari dari karya ini?" />
        </div>

        {f.jenis === "video" && (
          <div className="animate-dissolve">
            <label className="label" htmlFor="youtube">Link YouTube</label>
            <input
              id="youtube"
              className="field"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={f.youtube}
              onChange={set("youtube")}
              placeholder="https://youtu.be/…"
              aria-invalid={ytSalah || undefined}
              aria-describedby="youtube-info"
            />
            <p id="youtube-info" className={`mt-2 text-xs ${ytSalah ? "font-semibold text-salmon-700" : "text-muted"}`}>
              {ytSalah
                ? "Ini bukan link YouTube. Salin link dari tombol Bagikan di YouTube."
                : "Unggah videonya ke YouTube dulu (boleh Tidak publik / Unlisted), lalu tempel link-nya di sini."}
            </p>
            {yt && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={youtubeThumb(yt)} alt="Pratinjau video" referrerPolicy="no-referrer" className="animate-dissolve mt-3 aspect-video w-full rounded-xl bg-teal-50 object-cover" />
            )}
          </div>
        )}

        <div>
          <label className="label" htmlFor="isi">{f.jenis === "tulisan" ? "Isi tulisan" : "Cerita di balik karya (opsional)"}</label>
          <textarea
            id="isi"
            className={`field leading-relaxed ${f.jenis === "tulisan" ? "min-h-64 lg:min-h-96" : "min-h-32"}`}
            maxLength={MAX_ISI}
            value={f.isi}
            onChange={set("isi")}
            placeholder={f.jenis === "tulisan" ? "Tulis materi, tips, atau pengalamanmu. Pisahkan paragraf dengan baris kosong. Link otomatis bisa diklik." : "Bagaimana karya ini dibuat, alat apa yang dipakai, dan tips untuk yang ingin mencoba."}
          />
          {f.isi.length > MAX_ISI * 0.8 && <p className="mt-1 text-right text-xs text-muted">{f.isi.length}/{MAX_ISI}</p>}
        </div>

        <div>
          <span className="label">Kategori</span>
          <div className="flex flex-wrap gap-2">
            {KATEGORI_KARYA.map((k) => (
              <button
                type="button"
                key={k}
                aria-pressed={f.kategori === k}
                onClick={() => setF({ ...f, kategori: f.kategori === k ? "" : k })}
                className={`chip px-3 py-1.5 text-xs transition ${f.kategori === k ? "bg-teal text-white" : "bg-teal-50 text-teal"}`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="angkatan">Angkatan</label>
          <input id="angkatan" className="field" maxLength={MAX_ANGKATAN} value={f.angkatan} onChange={set("angkatan")} placeholder="Contoh: 2026" />
        </div>
      </div>

      <div className="space-y-4 lg:sticky lg:top-10">
        <div className={`card space-y-3 p-5 lg:p-6 busy-dim ${busy ? "is-busy" : ""}`}>
          <div className="flex items-center justify-between">
            <span className="label mb-0">{f.jenis === "gambar" ? "Gambar karya" : "Gambar (opsional)"}</span>
            <span className="text-xs text-muted">{jumlahGambar}/{MAX_GAMBAR}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {lama.map((g) => (
              <div key={g.id} className="animate-dissolve relative aspect-square overflow-hidden rounded-xl bg-mint-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/karya-gambar/${g.id}`} alt="" className="size-full object-cover" />
                <button type="button" onClick={() => hapusGambar(g.id)} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-teal/85 text-white" aria-label="Hapus gambar">{X}</button>
              </div>
            ))}
            {previews.map((src, i) => (
              <div key={src} className="animate-dissolve relative aspect-square overflow-hidden rounded-xl bg-mint-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="size-full object-cover" />
                <button type="button" onClick={() => setBaru((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-teal/85 text-white" aria-label="Batalkan gambar">{X}</button>
              </div>
            ))}
            {sisa > 0 && (
              <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-teal/25 text-center text-teal transition hover:bg-mint-50 focus-within:border-salmon-600 focus-within:bg-mint-50">
                <span className="grid justify-items-center gap-0.5"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span className="text-[10px] font-semibold">Gambar</span></span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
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
          <p className="text-xs text-muted">Gambar pertama jadi sampul. Maksimal {MAX_GAMBAR} gambar, diperkecil otomatis. Video tidak diunggah ke sini, pakai link YouTube.</p>
        </div>

        <fieldset className="card space-y-3 border-2 border-salmon/40 p-5 lg:p-6">
          <legend className="sr-only">Izin dan privasi</legend>
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-teal-700">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>
            </span>
            <div className="text-sm">
              <p className="font-bold text-teal">Izin dan privasi</p>
              <p className="mt-0.5 text-muted">
                Karya di Perpustakaan bisa dilihat semua pengguna JAM, termasuk anak magang tahun-tahun berikutnya.
                {staff ? " Karyamu langsung terbit." : " Pembimbing atau admin memeriksanya dulu sebelum terbit."}
              </p>
            </div>
          </div>
          <ul className="space-y-2">
            {PERNYATAAN.map((p) => (
              <li key={p.id}>
                <label className={`flex cursor-pointer gap-3 rounded-xl p-3 text-sm leading-snug transition ${centang[p.id] ? "bg-mint-50" : "bg-cream"}`}>
                  <input
                    type="checkbox"
                    className="mt-0.5 size-5 shrink-0"
                    checked={!!centang[p.id]}
                    onChange={(e) => setCentang({ ...centang, [p.id]: e.target.checked })}
                    required
                  />
                  <span>{p.teks}</span>
                </label>
              </li>
            ))}
          </ul>
          {publik && (
            <div className="border-t border-teal/10 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Opsional</p>
              <label className={`flex cursor-pointer gap-3 rounded-xl p-3 text-sm leading-snug transition ${izinPublik ? "bg-mint-50" : "bg-cream"}`}>
                <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={izinPublik} onChange={(e) => setIzinPublik(e.target.checked)} />
                <span>
                  Boleh ditampilkan juga di <b>halaman publik</b> Perpustakaan, yang bisa dibuka siapa saja tanpa login, kalau admin memilihnya.
                  Namaku, sekolah, dan foto profilku tidak ikut ditampilkan. Izin ini bisa kucabut kapan saja dengan mengubah karya.
                </span>
              </label>
            </div>
          )}
          {!isNew && <p className="text-xs text-muted">Pernyataan ini dicentang ulang setiap kali karya diubah.{!staff && awal.status === "terbit" ? " Perubahan akan ditinjau lagi sebelum tampil." : ""}</p>}
        </fieldset>

        {error && <p role="alert" className="animate-dissolve rounded-xl bg-blush px-4 py-3 text-sm font-medium text-teal-700">{error}</p>}

        <button className="btn-primary w-full" disabled={!!busy} aria-live="polite">
          <span key={busy || "idle"} className="animate-dissolve">{busy || (isNew ? (staff ? "Terbitkan karya" : "Kirim untuk ditinjau") : "Simpan perubahan")}</span>
        </button>
        {kurang && !busy && <p className="-mt-2 text-center text-xs text-muted">{kurang}</p>}
      </div>
    </form>
  );
}
