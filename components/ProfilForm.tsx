"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { squareImage } from "@/lib/image";

type Awal = {
  nama: string;
  peran: string;
  sekolah: string;
  jurusan: string;
  tgl_mulai: string;
  tgl_selesai: string;
};

/** Profile photo with "Ganti foto" / "Pakai foto Google". */
export function FotoProfil({ nama, fotoUrl, unggahan }: { nama: string; fotoUrl: string; unggahan: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="flex items-center gap-4">
      <div className={`busy-dim relative shrink-0 ${busy ? "is-busy" : ""}`}>
        {fotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={fotoUrl} src={fotoUrl} alt="" className="animate-dissolve size-20 rounded-full object-cover ring-4 ring-mint" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-20 place-items-center rounded-full bg-mint text-3xl font-extrabold text-teal ring-4 ring-mint">{nama[0]}</span>
        )}
      </div>
      <div className="min-w-0 space-y-1.5">
        <label className={`btn-ghost cursor-pointer px-4 py-2 text-sm focus-within:ring-2 focus-within:ring-salmon-600 ${busy ? "pointer-events-none opacity-60" : ""}`}>
          <span key={busy} className="animate-dissolve" aria-live="polite">{busy || "Ganti foto"}</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={!!busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setError("");
              setBusy("Mengunggah…");
              try {
                const fd = new FormData();
                fd.append("file", await squareImage(file), "profil.jpg");
                const r = await fetch("/api/profil/foto", { method: "POST", body: fd });
                if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Gagal mengunggah foto");
                router.refresh();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Gagal mengunggah foto");
              }
              setBusy("");
            }}
          />
        </label>
        {unggahan && (
          <button
            type="button"
            className="block text-xs font-semibold text-muted underline-offset-2 hover:underline"
            disabled={!!busy}
            onClick={async () => {
              setBusy("Menghapus…");
              const r = await fetch("/api/profil/foto", { method: "DELETE" }).catch(() => null);
              if (r?.ok) router.refresh();
              else setError("Gagal menghapus foto");
              setBusy("");
            }}
          >
            Pakai foto akun Google
          </button>
        )}
        {error && <p role="alert" className="animate-dissolve text-xs font-medium text-teal-700">{error}</p>}
      </div>
    </div>
  );
}

/** The person's own details. Role and mentor are shown, but only an admin can change them. */
export function ProfilForm({ awal }: { awal: Awal }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const magang = awal.peran === "magang";

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const body = Object.fromEntries(new FormData(e.currentTarget));
        const r = await fetch("/api/profil", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
        setBusy(false);
        if (r?.ok) {
          setSaved(true);
          router.refresh();
          setTimeout(() => setSaved(false), 2000);
        } else setError((await r?.json().catch(() => ({})))?.error ?? "Gagal menyimpan");
      }}
    >
      <div>
        <label className="label" htmlFor="nama">Nama lengkap</label>
        <input id="nama" name="nama" className="field" defaultValue={awal.nama} maxLength={80} required />
      </div>
      {magang && (
        <>
          <div>
            <label className="label" htmlFor="sekolah">Sekolah / kampus</label>
            <input id="sekolah" name="sekolah" className="field" defaultValue={awal.sekolah} maxLength={120} required />
          </div>
          <div>
            <label className="label" htmlFor="jurusan">Jurusan</label>
            <input id="jurusan" name="jurusan" className="field" defaultValue={awal.jurusan} maxLength={120} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <label className="label" htmlFor="tgl_mulai">Mulai magang</label>
              <input id="tgl_mulai" name="tgl_mulai" type="date" className="field" defaultValue={awal.tgl_mulai} required />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="tgl_selesai">Selesai</label>
              <input id="tgl_selesai" name="tgl_selesai" type="date" className="field" defaultValue={awal.tgl_selesai} />
            </div>
          </div>
        </>
      )}
      {error && <p role="alert" className="animate-dissolve rounded-xl bg-blush px-4 py-3 text-sm font-medium text-teal-700">{error}</p>}
      <button className="btn-primary w-full" disabled={busy} aria-live="polite">
        <span key={`${busy}${saved}`} className="animate-dissolve">{busy ? "Menyimpan…" : saved ? "Tersimpan" : "Simpan profil"}</span>
      </button>
    </form>
  );
}
