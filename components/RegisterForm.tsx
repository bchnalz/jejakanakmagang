"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Pembimbing = { id: string; nama: string };

export function RegisterForm({ nama, email, pembimbing }: { nama: string; email: string; pembimbing: Pembimbing[] }) {
  const router = useRouter();
  const [peran, setPeran] = useState<"magang" | "pembimbing">("magang");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const r = await fetch("/api/daftar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, peran }),
    });
    if (r.ok) router.refresh();
    else {
      setError((await r.json().catch(() => ({}))).error ?? "Gagal mendaftar");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5 text-left">
      <div>
        <h2 className="text-lg font-bold text-teal">Daftar ke JAM</h2>
        <p className="text-sm text-muted">Masuk sebagai {email}. Setelah daftar, admin akan mengonfirmasi akunmu.</p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-full bg-teal-50 p-1">
        {(["magang", "pembimbing"] as const).map((p) => (
          <button
            type="button"
            key={p}
            onClick={() => setPeran(p)}
            className={`rounded-full py-2 text-sm font-semibold transition ${peran === p ? "bg-teal text-white" : "text-teal"}`}
          >
            {p === "magang" ? "Anak magang" : "Pembimbing"}
          </button>
        ))}
      </div>

      <div>
        <label className="label" htmlFor="nama">Nama lengkap</label>
        <input id="nama" name="nama" className="field" defaultValue={nama} required />
      </div>

      {peran === "magang" && (
        <>
          <div>
            <label className="label" htmlFor="sekolah">Sekolah / kampus</label>
            <input id="sekolah" name="sekolah" className="field" placeholder="SMK Negeri 1 …" required />
          </div>
          <div>
            <label className="label" htmlFor="jurusan">Jurusan</label>
            <input id="jurusan" name="jurusan" className="field" placeholder="Desain Komunikasi Visual" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <label className="label" htmlFor="tgl_mulai">Mulai magang</label>
              <input id="tgl_mulai" name="tgl_mulai" type="date" className="field" required />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="tgl_selesai">Selesai</label>
              <input id="tgl_selesai" name="tgl_selesai" type="date" className="field" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="pembimbing_id">Pembimbing</label>
            <select id="pembimbing_id" name="pembimbing_id" className="field" defaultValue="">
              <option value="">Belum tahu / pilih nanti</option>
              {pembimbing.map((p) => (
                <option key={p.id} value={p.id}>{p.nama}</option>
              ))}
            </select>
          </div>
        </>
      )}

      {error && <p role="alert" className="animate-dissolve rounded-xl bg-blush px-4 py-3 text-sm font-medium text-teal-700">{error}</p>}
      <button className="btn-accent w-full" disabled={busy}>
        <span key={String(busy)} className="animate-dissolve">{busy ? "Mengirim…" : "Daftar"}</span>
      </button>
    </form>
  );
}
