"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Review buttons for mentors/admins, and edit/withdraw for the author. */
export function AksiKarya({ id, status, bolehTinjau, bolehUbah }: { id: string; status: string; bolehTinjau: boolean; bolehUbah: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [tolak, setTolak] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState("");

  async function kirim(aksi: "terbitkan" | "tolak") {
    setError("");
    setBusy(aksi);
    const r = await fetch(`/api/karya/${id}/tinjau`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aksi, catatan }),
    });
    if (r.ok) {
      setTolak(false);
      setCatatan("");
      router.refresh();
    } else setError((await r.json().catch(() => ({}))).error ?? "Gagal menyimpan");
    setBusy("");
  }

  async function hapus() {
    if (!confirm("Tarik karya ini dari Perpustakaan? Karya dan gambarnya akan dihapus.")) return;
    setBusy("hapus");
    const r = await fetch(`/api/karya/${id}`, { method: "DELETE" });
    if (r.ok) {
      router.push("/perpustakaan?lihat=saya");
      router.refresh();
    } else {
      setError((await r.json().catch(() => ({}))).error ?? "Gagal menghapus");
      setBusy("");
    }
  }

  return (
    <div className={`space-y-3 busy-dim ${busy ? "is-busy" : ""}`}>
      {bolehTinjau && (
        <section className="card space-y-3 p-5">
          <h2 className="font-bold text-teal">{status === "terbit" ? "Tinjauan" : "Tinjau karya ini"}</h2>
          <p className="text-sm text-muted">
            {status === "menunggu"
              ? "Periksa isinya: bukan karya orang lain, tidak memuat wajah, nama, atau data instansi tanpa izin."
              : status === "terbit"
                ? "Karya ini sudah terbit. Tarik kembali kalau ternyata ada yang perlu diperbaiki."
                : "Karya ini dikembalikan ke pembuatnya untuk diperbaiki."}
          </p>
          {tolak && (
            <div className="animate-dissolve">
              <label className="label" htmlFor="catatan">Apa yang perlu diperbaiki?</label>
              <textarea id="catatan" className="field min-h-24 text-sm" maxLength={500} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: wajah pelanggan terlihat di gambar kedua, mohon diburamkan." autoFocus />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {status !== "terbit" && !tolak && (
              <button className="btn-primary flex-1" disabled={!!busy} onClick={() => kirim("terbitkan")}>Terbitkan</button>
            )}
            {tolak ? (
              <>
                <button className="btn-ghost" disabled={!!busy} onClick={() => setTolak(false)}>Batal</button>
                <button className="btn-danger flex-1" disabled={!!busy || !catatan.trim()} onClick={() => kirim("tolak")}>Kembalikan ke pembuat</button>
              </>
            ) : (
              status !== "ditolak" && (
                <button className="btn-danger" disabled={!!busy} onClick={() => setTolak(true)}>{status === "terbit" ? "Tarik kembali" : "Minta perbaikan"}</button>
              )
            )}
          </div>
        </section>
      )}
      {bolehUbah && (
        <div className="flex gap-2">
          <Link href={`/perpustakaan/${id}/ubah`} className="btn-ghost flex-1">Ubah karya</Link>
          <button className="btn-danger" disabled={!!busy} onClick={hapus}>Hapus</button>
        </div>
      )}
      {error && <p role="alert" className="animate-dissolve rounded-xl bg-blush px-4 py-3 text-sm font-medium text-teal-700">{error}</p>}
    </div>
  );
}
