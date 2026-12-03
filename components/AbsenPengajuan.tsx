"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type ShiftOpsi = { kode: string; nama: string; masuk: string; pulang: string };

const JENIS = [
  { v: "koreksi", l: "Koreksi jam", d: "Lupa absen masuk/pulang, atau jamnya salah" },
  { v: "izin", l: "Izin", d: "Tidak masuk dengan alasan" },
  { v: "sakit", l: "Sakit", d: "Tidak masuk karena sakit" },
] as const;

/**
 * Request a correction or leave. Interns send it for approval; a mentor/admin
 * filling it for an intern (`langsung`) applies it at once. Both are logged.
 */
export function FormPengajuan({
  shifts,
  userId,
  langsung,
  awal,
  hariIni,
}: {
  shifts: ShiftOpsi[];
  userId?: string;
  langsung?: boolean;
  awal?: { jenis?: string; tanggal?: string };
  hariIni: string;
}) {
  const router = useRouter();
  const [jenis, setJenis] = useState<string>(awal?.jenis && JENIS.some((j) => j.v === awal.jenis) ? awal.jenis : "koreksi");
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      jenis,
      tanggal: f.get("tanggal"),
      shift: f.get("shift") ?? "",
      masuk_jam: f.get("masuk_jam") ?? "",
      pulang_jam: f.get("pulang_jam") ?? "",
      alasan: f.get("alasan"),
      ...(userId ? { user_id: userId } : {}),
      ...(langsung ? { langsung: true } : {}),
    };
    setBusy(true);
    setPesan(null);
    const r = await fetch("/api/absensi/pengajuan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : { error: "Tidak ada sinyal. Coba lagi saat online." };
    setBusy(false);
    if (!r?.ok) return setPesan({ ok: false, t: j.error ?? "Gagal mengirim" });
    setPesan({ ok: true, t: langsung ? "Tersimpan dan sudah diterapkan." : "Terkirim. Pembimbing atau admin akan memeriksanya." });
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={kirim} className="space-y-3">
      <fieldset>
        <legend className="label mb-1">Jenis</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {JENIS.map((j) => (
            <button
              key={j.v}
              type="button"
              aria-pressed={jenis === j.v}
              onClick={() => setJenis(j.v)}
              className={`rounded-xl px-2 py-2 text-sm font-semibold ${jenis === j.v ? "bg-teal text-white" : "bg-teal-50 text-teal"}`}
            >
              {j.l}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">{JENIS.find((j) => j.v === jenis)?.d}</p>
      </fieldset>
      <label className="label block">Tanggal{jenis === "koreksi" ? " (hari shift dimulai)" : ""}
        <input name="tanggal" type="date" required defaultValue={awal?.tanggal ?? hariIni} max={jenis === "koreksi" && !langsung ? hariIni : undefined} className="field mt-1" />
      </label>
      {jenis === "koreksi" && (
        <>
          <label className="label block">Shift
            <select name="shift" required className="field mt-1" defaultValue={shifts[0]?.kode}>
              {shifts.map((s) => <option key={s.kode} value={s.kode}>{s.nama} ({s.masuk.replace(":", ".")}–{s.pulang.replace(":", ".")})</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="label block">Jam masuk
              <input name="masuk_jam" type="time" className="field mt-1" />
            </label>
            <label className="label block">Jam pulang
              <input name="pulang_jam" type="time" className="field mt-1" />
            </label>
          </div>
          <p className="text-xs text-muted">Isi yang perlu dibetulkan saja. Kosongkan jam yang sudah benar.</p>
        </>
      )}
      <label className="label block">Alasan
        <textarea name="alasan" required maxLength={500} rows={2} className="field mt-1" placeholder={jenis === "koreksi" ? "Mis. lupa geser Pulang karena HP mati" : "Mis. acara keluarga / demam"} />
      </label>
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Mengirim…" : langsung ? "Simpan koreksi" : "Kirim pengajuan"}</button>
      {pesan && <p role={pesan.ok ? "status" : "alert"} className={`rounded-xl p-3 text-sm ${pesan.ok ? "bg-mint text-teal-700" : "bg-blush"}`}>{pesan.t}</p>}
    </form>
  );
}

export function PutuskanPengajuan({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [catatan, setCatatan] = useState("");
  async function putus(setuju: boolean) {
    setBusy(true);
    const r = await fetch(`/api/absensi/pengajuan/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ setuju, catatan }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      alert((await r?.json().catch(() => ({})))?.error ?? "Gagal menyimpan");
      return;
    }
    router.refresh();
  }
  return (
    <div className={`busy-dim mt-2 space-y-2 ${busy ? "is-busy" : ""}`}>
      <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={300} placeholder="Catatan (opsional)" className="field py-2 text-sm" aria-label="Catatan keputusan" />
      <div className="flex gap-2">
        <button className="btn-primary flex-1 py-2" disabled={busy} onClick={() => putus(true)}>Setujui</button>
        <button className="btn-danger py-2" disabled={busy} onClick={() => putus(false)}>Tolak</button>
      </div>
    </div>
  );
}

/** Mentor/admin: pick the intern's shift. Saved at once; lateness is measured against it. */
export function PilihShift({ userId, shifts, awal }: { userId: string; shifts: { kode: string; nama: string; masuk: string; pulang: string }[]; awal: string }) {
  const router = useRouter();
  const [nilai, setNilai] = useState(awal);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState("");
  async function simpan(kode: string) {
    const lama = nilai;
    setNilai(kode);
    setBusy(true);
    setPesan("");
    const r = await fetch("/api/absensi/shift", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: userId, shift: kode }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      setNilai(lama);
      setPesan((await r?.json().catch(() => ({})))?.error ?? "Gagal menyimpan");
      return;
    }
    setPesan("Tersimpan");
    router.refresh();
  }
  return (
    <div className={`busy-dim ${busy ? "is-busy" : ""}`}>
      <select value={nilai} onChange={(e) => simpan(e.target.value)} disabled={busy} className="field py-2" aria-label="Shift anak magang">
        {shifts.map((s) => (
          <option key={s.kode} value={s.kode}>{s.nama} ({s.masuk.replace(":", ".")}–{s.pulang.replace(":", ".")})</option>
        ))}
      </select>
      {pesan && <p className={`mt-1 text-xs ${pesan === "Tersimpan" ? "text-teal" : "text-salmon-700"}`}>{pesan}</p>}
    </div>
  );
}
