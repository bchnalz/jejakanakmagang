"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type U = { id: string; nama: string; email: string; peran: string; status: string; instalasi?: string; sekolah: string; jurusan: string; pembimbing_id: string; tgl_mulai: string; tgl_selesai: string; didaftar_pada: string };
type S = { id: string; nama: string };
type Settings = { nama_instansi: string; ukuran_kertas: string; hari_kerja: string; pustaka_publik: string; pustaka_publik_index: string };

const JAM = Array.from({ length: 15 }, (_, i) => String(7 + i)); // 07–21 WIB, matches vercel.json

async function patchUser(id: string, body: Record<string, string>) {
  const r = await fetch(`/api/admin/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) alert((await r.json().catch(() => ({}))).error ?? "Gagal menyimpan");
  return r.ok;
}

function PilihPembimbing({ name, value, pembimbing, id, onChange, kosong = "Belum ditentukan" }: { name?: string; value: string; pembimbing: S[]; id?: string; onChange?: (v: string) => void; kosong?: string }) {
  return (
    <select id={id} name={name} value={onChange ? value : undefined} defaultValue={onChange ? undefined : value} onChange={onChange && ((e) => onChange(e.target.value))} className="field mt-1 py-2">
      <option value="">{kosong}</option>
      {pembimbing.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
    </select>
  );
}

export function Pendaftar({ users, pembimbing }: { users: U[]; pembimbing: S[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [pilih, setPilih] = useState<Record<string, string>>({});
  if (!users.length) return <p className="text-sm text-muted">Tidak ada pendaftar yang menunggu.</p>;
  return (
    <ul className="space-y-3">
      {users.map((u) => {
        const pid = pilih[u.id] ?? u.pembimbing_id;
        return (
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
            {u.peran === "magang" && (
              <label className="mt-3 block text-xs font-semibold text-muted">Pembimbing
                <PilihPembimbing value={pid} pembimbing={pembimbing} onChange={(v) => setPilih({ ...pilih, [u.id]: v })} />
              </label>
            )}
            <div className="mt-3 flex gap-2">
              <button
                className="btn-primary flex-1 py-2"
                disabled={!!busy}
                onClick={async () => {
                  setBusy(u.id);
                  const body: Record<string, string> = { status: "aktif" };
                  if (u.peran === "magang") body.pembimbing_id = pid;
                  if (await patchUser(u.id, body)) router.refresh();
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
        );
      })}
    </ul>
  );
}

export function DaftarPengguna({ users, pembimbing, myId, instalasi = [] }: { users: U[]; pembimbing: S[]; myId: string; instalasi?: { kode: string; nama: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState("");
  const [peran, setPeran] = useState("");
  const [busy, setBusy] = useState(false);
  const nama = Object.fromEntries(pembimbing.map((p) => [p.id, p.nama]));
  return (
    <ul className="divide-y divide-teal/10">
      {users.map((u) => {
        const isOpen = open === u.id;
        const magang = (isOpen && peran ? peran : u.peran) === "magang";
        return (
          <li key={u.id} className="py-2.5">
            <button
              className="flex w-full items-center justify-between gap-2 text-left"
              aria-expanded={isOpen}
              onClick={() => {
                setOpen(isOpen ? "" : u.id);
                setPeran(u.peran);
              }}
            >
              <div className="min-w-0">
                <div className="truncate font-semibold">{u.nama}</div>
                <div className="truncate text-xs text-muted">
                  {u.peran === "magang"
                    ? `Pembimbing: ${(u.pembimbing_id && nama[u.pembimbing_id]) || "belum ditentukan"}`
                    : u.email}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <span className="chip bg-teal-50 text-teal">{u.peran}</span>
                <span className={`chip ${u.status === "aktif" ? "bg-mint text-teal" : "bg-blush text-teal-700"}`}>{u.status}</span>
              </div>
            </button>
            {isOpen && (
              <form
                className={`animate-dissolve busy-dim mt-3 grid grid-cols-2 gap-2 rounded-xl bg-cream p-3 ${busy ? "is-busy" : ""}`}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
                  setBusy(true);
                  const ok = await patchUser(u.id, body);
                  setBusy(false);
                  if (ok) {
                    setOpen("");
                    router.refresh();
                  }
                }}
              >
                <div className="col-span-2 truncate text-xs text-muted">{u.email}</div>
                <label className="text-xs font-semibold text-muted">Peran
                  <select name="peran" value={peran} onChange={(e) => setPeran(e.target.value)} className="field mt-1 py-2" disabled={u.id === myId}>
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
                {magang && (
                  <label className="col-span-2 text-xs font-semibold text-muted">Pembimbing
                    <PilihPembimbing name="pembimbing_id" value={u.pembimbing_id} pembimbing={pembimbing.filter((p) => p.id !== u.id)} />
                  </label>
                )}
                {instalasi.length > 0 && (
                  <label className="col-span-2 text-xs font-semibold text-muted">Instalasi
                    <select name="instalasi" defaultValue={u.instalasi || instalasi[0].kode} className="field mt-1 py-2">
                      {instalasi.map((i) => <option key={i.kode} value={i.kode}>{i.nama}</option>)}
                    </select>
                  </label>
                )}
                <label className="col-span-2 text-xs font-semibold text-muted">Nama
                  <input name="nama" defaultValue={u.nama} className="field mt-1 py-2" maxLength={80} required />
                </label>
                {magang && (
                  <>
                    <label className="col-span-2 text-xs font-semibold text-muted">Sekolah / kampus
                      <input name="sekolah" defaultValue={u.sekolah} className="field mt-1 py-2" maxLength={120} required />
                    </label>
                    <label className="col-span-2 text-xs font-semibold text-muted">Jurusan
                      <input name="jurusan" defaultValue={u.jurusan} className="field mt-1 py-2" maxLength={120} />
                    </label>
                    <label className="min-w-0 text-xs font-semibold text-muted">Mulai
                      <input name="tgl_mulai" type="date" defaultValue={u.tgl_mulai} className="field mt-1 py-2" required />
                    </label>
                    <label className="min-w-0 text-xs font-semibold text-muted">Selesai
                      <input name="tgl_selesai" type="date" defaultValue={u.tgl_selesai} className="field mt-1 py-2" />
                    </label>
                  </>
                )}
                <button className="btn-primary col-span-2 py-2" disabled={busy}>Simpan</button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Move all interns of one mentor to another (e.g. when a mentor leaves). */
export function PindahBimbingan({ pembimbing, jumlah }: { pembimbing: S[]; jumlah: Record<string, number> }) {
  const router = useRouter();
  const [dari, setDari] = useState("");
  const [ke, setKe] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasil, setHasil] = useState("");
  const n = jumlah[dari] ?? 0;
  const label = (id: string) => (id ? pembimbing.find((p) => p.id === id)?.nama ?? "?" : "Tanpa pembimbing");
  return (
    <form
      className={`busy-dim space-y-3 ${busy ? "is-busy" : ""}`}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!confirm(`Pindahkan ${n} anak magang dari ${label(dari)} ke ${label(ke)}?`)) return;
        setBusy(true);
        setHasil("");
        const r = await fetch("/api/admin/pembimbing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dari, ke }) }).catch(() => null);
        const j = await r?.json().catch(() => ({}));
        setBusy(false);
        if (r?.ok) {
          setHasil(`${j.dipindah} anak magang dipindahkan ke ${label(ke)}.`);
          router.refresh();
        } else alert(j?.error ?? "Gagal memindahkan");
      }}
    >
      <div className="grid gap-2">
        <label className="min-w-0 text-xs font-semibold text-muted">Dari
          <select value={dari} onChange={(e) => setDari(e.target.value)} className="field mt-1 py-2">
            <option value="">Tanpa pembimbing ({jumlah[""] ?? 0})</option>
            {pembimbing.map((p) => <option key={p.id} value={p.id}>{p.nama} ({jumlah[p.id] ?? 0})</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted">Ke
          <PilihPembimbing value={ke} pembimbing={pembimbing} onChange={setKe} kosong="Tanpa pembimbing" />
        </label>
      </div>
      <button className="btn-ghost w-full" disabled={busy || !n || dari === ke}>
        {n ? `Pindahkan ${n} anak magang` : "Tidak ada anak magang untuk dipindah"}
      </button>
      {hasil && <p role="status" className="animate-dissolve text-xs font-medium text-teal">{hasil}</p>}
    </form>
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
          <label className="label" htmlFor="ukuran_kertas">Kertas cetak absensi</label>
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
      <fieldset className="space-y-3 rounded-2xl bg-cream p-4">
        <legend className="sr-only">Perpustakaan publik</legend>
        <div>
          <label className="label" htmlFor="pustaka_publik">Halaman publik Perpustakaan</label>
          <select id="pustaka_publik" name="pustaka_publik" className="field" defaultValue={settings.pustaka_publik}>
            <option value="0">Mati: hanya pengguna JAM</option>
            <option value="1">Nyala: karya terpilih, tanpa login</option>
          </select>
          <p className="mt-1.5 text-xs text-muted">
            Nyalakan hanya kalau instansi sudah mengizinkan. Yang tampil hanya karya yang pembuatnya mengizinkan dan Anda pilih satu per satu, tanpa nama atau data pribadi.
            Mematikan di sini langsung menyembunyikan semuanya.{settings.pustaka_publik === "1" ? " Alamatnya: /pustaka" : ""}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="pustaka_publik_index">Mesin pencari (Google)</label>
          <select id="pustaka_publik_index" name="pustaka_publik_index" className="field" defaultValue={settings.pustaka_publik_index}>
            <option value="0">Jangan diindeks</option>
            <option value="1">Boleh muncul di Google</option>
          </select>
        </div>
      </fieldset>
      <button className="btn-primary w-full" aria-live="polite">
        <span key={String(saved)} className="animate-dissolve">{saved ? "Tersimpan" : "Simpan pengaturan"}</span>
      </button>
    </form>
  );
}

function tglSingkat(d: string) {
  if (!d) return "belum pernah";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export function PengaturanPengingat({
  jam,
  ringkasan,
  terakhir,
  saranSecret,
  pushSiap,
}: {
  jam: string;
  ringkasan: string;
  terakhir: { pengingat: string; ringkasan: string };
  saranSecret: string;
  pushSiap: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [salin, setSalin] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const body = { jam_pengingat: f.get("jam_pengingat"), ringkasan_mingguan: f.get("ringkasan_mingguan") ? "ya" : "tidak" };
        const r = await fetch("/api/admin/pengaturan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (r.ok) {
          setSaved(true);
          router.refresh();
          setTimeout(() => setSaved(false), 2000);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="jam_pengingat">Pengingat isi kegiatan</label>
        <select id="jam_pengingat" name="jam_pengingat" className="field" defaultValue={jam}>
          <option value="">Mati</option>
          {JAM.map((j) => <option key={j} value={j}>Pukul {j.padStart(2, "0")}.00 WIB</option>)}
        </select>
        <p className="mt-1 text-xs text-muted">Dikirim di hari kerja ke anak magang yang belum mengisi kegiatan hari itu, sekali sehari (bisa mundur sampai ±1 jam).</p>
      </div>
      <label className="flex items-start gap-3 rounded-xl bg-mint-50 p-3 text-sm">
        <input type="checkbox" name="ringkasan_mingguan" defaultChecked={ringkasan === "ya"} className="mt-0.5 size-4 accent-teal" />
        <span>
          <span className="font-semibold text-teal">Ringkasan mingguan untuk pembimbing</span>
          <span className="block text-xs text-muted">Senin pagi: siapa yang lengkap dan siapa yang belum minggu lalu.</span>
        </span>
      </label>
      <p className="text-xs text-muted">
        Terakhir: pengingat {tglSingkat(terakhir.pengingat)} · ringkasan minggu {tglSingkat(terakhir.ringkasan)}
      </p>
      {!pushSiap && <p className="rounded-xl bg-blush/60 p-3 text-xs text-teal-700">Notifikasi push belum disiapkan (kunci VAPID kosong), jadi pengingat belum bisa terkirim.</p>}
      {saranSecret && (
        <div className="rounded-xl bg-blush/60 p-3 text-xs text-teal-700">
          <p className="font-semibold">Satu langkah lagi supaya pengingat jalan:</p>
          <p className="mt-1">Di Vercel → Settings → Environment Variables, tambahkan <code className="font-mono">CRON_SECRET</code> dengan nilai di bawah, lalu Redeploy.</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2 py-1.5 font-mono text-[11px] text-ink">{saranSecret}</code>
            <button
              type="button"
              className="btn-ghost shrink-0 px-3 py-1.5 text-xs"
              onClick={async () => {
                await navigator.clipboard.writeText(saranSecret).catch(() => {});
                setSalin(true);
                setTimeout(() => setSalin(false), 1500);
              }}
            >
              {salin ? "Tersalin" : "Salin"}
            </button>
          </div>
        </div>
      )}
      <button className="btn-primary w-full" aria-live="polite">
        <span key={String(saved)} className="animate-dissolve">{saved ? "Tersimpan" : "Simpan pengingat"}</span>
      </button>
    </form>
  );
}
