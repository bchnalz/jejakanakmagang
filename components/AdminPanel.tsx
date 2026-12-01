"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type U = { id: string; nama: string; email: string; peran: string; status: string; sekolah: string; jurusan: string; pembimbing_id: string; tgl_mulai: string; didaftar_pada: string };
type S = { id: string; nama: string };
type Settings = { nama_instansi: string; ukuran_kertas: string; hari_kerja: string };

async function patchUser(id: string, body: Record<string, string>) {
  const r = await fetch(`/api/admin/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) alert((await r.json().catch(() => ({}))).error ?? "Gagal menyimpan");
  return r.ok;
}

export function Pendaftar({ users }: { users: U[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  if (!users.length) return <p className="text-sm text-muted">Tidak ada pendaftar yang menunggu.</p>;
  return (
    <ul className="space-y-3">
      {users.map((u) => (
        <li key={u.id} className={`animate-dissolve busy-dim rounded-xl bg-mint-50 p-3 ${busy === u.id ? "is-busy" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-bold">{u.nama}</div>
              <div className="truncate text-xs text-muted">{u.email}</div>
              <div className="mt-1 text-xs">
                <span className="chip mr-1 bg-white text-teal">{u.peran}</span>
                {[u.sekolah, u.jurusan].filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              className="btn-primary flex-1 py-2"
              disabled={!!busy}
              onClick={async () => {
                setBusy(u.id);
                if (await patchUser(u.id, { status: "aktif" })) router.refresh();
                setBusy("");
              }}
            >
              Setujui
            </button>
            <button
              className="btn-danger py-2"
              disabled={!!busy}
              onClick={async () => {
                if (!confirm(`Tolak pendaftaran ${u.nama}?`)) return;
                setBusy(u.id);
                if (await patchUser(u.id, { status: "ditolak" })) router.refresh();
                setBusy("");
              }}
            >
              Tolak
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DaftarPengguna({ users, pembimbing, myId }: { users: U[]; pembimbing: S[]; myId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState("");
  return (
    <ul className="divide-y divide-teal/10">
      {users.map((u) => (
        <li key={u.id} className="py-2.5">
          <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(open === u.id ? "" : u.id)}>
            <div className="min-w-0">
              <div className="truncate font-semibold">{u.nama}</div>
              <div className="truncate text-xs text-muted">{u.email}</div>
            </div>
            <div className="flex shrink-0 gap-1">
              <span className="chip bg-teal-50 text-teal">{u.peran}</span>
              <span className={`chip ${u.status === "aktif" ? "bg-mint text-teal" : "bg-blush text-teal-700"}`}>{u.status}</span>
            </div>
          </button>
          {open === u.id && (
            <form
              className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-cream p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
                if (await patchUser(u.id, body)) {
                  setOpen("");
                  router.refresh();
                }
              }}
            >
              <label className="text-xs font-semibold text-muted">Peran
                <select name="peran" defaultValue={u.peran} className="field mt-1 py-2" disabled={u.id === myId}>
                  <option value="magang">magang</option>
                  <option value="pembimbing">pembimbing</option>
                  <option value="admin">admin</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-muted">Status
                <select name="status" defaultValue={u.status} className="field mt-1 py-2" disabled={u.id === myId}>
                  <option value="menunggu">menunggu</option>
                  <option value="aktif">aktif</option>
                  <option value="ditolak">ditolak</option>
                  <option value="nonaktif">nonaktif</option>
                </select>
              </label>
              {u.peran === "magang" && (
                <label className="col-span-2 text-xs font-semibold text-muted">Pembimbing
                  <select name="pembimbing_id" defaultValue={u.pembimbing_id} className="field mt-1 py-2">
                    <option value="">Belum ditentukan</option>
                    {pembimbing.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
                  </select>
                </label>
              )}
              <button className="btn-primary col-span-2 py-2">Simpan</button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

export function KelolaStiker({ stiker }: { stiker: S[] }) {
  const router = useRouter();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const busy = progress !== null;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {stiker.map((s) => (
          <div key={s.id} className="animate-dissolve relative aspect-square rounded-xl bg-mint-50 p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/stiker/${s.id}`} alt={s.nama} className="size-full object-contain" />
            <button
              onClick={async () => {
                if (!confirm(`Hapus stiker ${s.nama}?`)) return;
                await fetch(`/api/admin/stiker/${s.id}`, { method: "DELETE" });
                router.refresh();
              }}
              className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-teal/85 text-white"
              aria-label={`Hapus stiker ${s.nama}`}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        ))}
      </div>
      <label className={`btn-ghost w-full cursor-pointer busy-dim focus-within:ring-2 focus-within:ring-salmon-600 ${busy ? "is-busy" : ""}`}>
        <span key={String(busy)} className="animate-dissolve" aria-live="polite">
          {progress ? `Mengunggah ${progress.done} dari ${progress.total}…` : "Tambah stiker (PNG/WebP, bisa banyak sekaligus)"}
        </span>
        <input
          type="file"
          accept="image/png,image/webp,image/gif"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            // Sorted by file name, so "01_ok.png", "02_siap.png", … keep their order in chat.
            const files = Array.from(e.target.files ?? []).sort((a, b) =>
              a.name.localeCompare(b.name, undefined, { numeric: true }),
            );
            e.target.value = "";
            if (!files.length) return;
            // One request per sticker: a whole pack in one request can pass the
            // server's 4.5 MB upload limit, and one bad file should not stop the rest.
            const failed: string[] = [];
            setProgress({ done: 0, total: files.length });
            for (const [i, f] of files.entries()) {
              const fd = new FormData();
              fd.append("file", f);
              const r = await fetch("/api/admin/stiker", { method: "POST", body: fd }).catch(() => null);
              if (!r?.ok) failed.push(`${f.name}: ${(await r?.json().catch(() => ({})))?.error ?? "gagal mengunggah"}`);
              setProgress({ done: i + 1, total: files.length });
            }
            setProgress(null);
            router.refresh();
            if (failed.length) alert(`${failed.length} stiker gagal diunggah:\n${failed.join("\n")}`);
          }}
        />
      </label>
      <p className="text-xs text-muted">Saran: gambar persegi 512×512 px, latar transparan, maks. 1 MB per stiker. Pilih semua file sekaligus; urutannya mengikuti nama file.</p>
    </div>
  );
}

export function Pengaturan({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        const r = await fetch("/api/admin/pengaturan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (r.ok) {
          setSaved(true);
          router.refresh();
          setTimeout(() => setSaved(false), 2000);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="nama_instansi">Nama instansi (kop laporan)</label>
        <input id="nama_instansi" name="nama_instansi" className="field" defaultValue={settings.nama_instansi} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="ukuran_kertas">Ukuran cetak</label>
          <select id="ukuran_kertas" name="ukuran_kertas" className="field" defaultValue={settings.ukuran_kertas}>
            <option value="B5">B5</option>
            <option value="A4">A4</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="hari_kerja">Hari kerja</label>
          <select id="hari_kerja" name="hari_kerja" className="field" defaultValue={settings.hari_kerja}>
            <option value="6">Senin–Sabtu</option>
            <option value="5">Senin–Jumat</option>
          </select>
        </div>
      </div>
      <button className="btn-primary w-full" aria-live="polite">
        <span key={String(saved)} className="animate-dissolve">{saved ? "Tersimpan" : "Simpan pengaturan"}</span>
      </button>
    </form>
  );
}
