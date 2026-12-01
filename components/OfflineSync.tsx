"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ANTREAN_KANAL,
  daftarAntrean,
  hapusAntrean,
  kirimSemua,
  simpanAntrean,
  idBaru,
  type EntriAntre,
} from "@/lib/antrean-core";
import { adaKirimLatar, EVENT_ANTREAN, hangatkan, kabariAntrean, mintaKirimLatar, waktuTersimpan } from "@/lib/offline-client";
import { mondayOf, tanggalPendek } from "@/lib/week";

const COBA_TIAP_MS = 60 * 1000;

/** The signed-in intern's queued entries, kept current across tabs and the service worker. */
export function useAntrean(pemilik: string) {
  const [list, setList] = useState<EntriAntre[] | null>(null);
  const muat = useCallback(() => {
    if (typeof indexedDB === "undefined") return setList([]);
    daftarAntrean()
      .then((all) => setList(all.filter((e) => e.pemilik === pemilik)))
      .catch(() => setList([]));
  }, [pemilik]);
  useEffect(() => {
    muat();
    let ch: BroadcastChannel | undefined;
    try {
      ch = new BroadcastChannel(ANTREAN_KANAL);
      ch.onmessage = muat;
    } catch {}
    window.addEventListener(EVENT_ANTREAN, muat);
    window.addEventListener("focus", muat);
    return () => {
      ch?.close();
      window.removeEventListener(EVENT_ANTREAN, muat);
      window.removeEventListener("focus", muat);
    };
  }, [muat]);
  return { list, muat };
}

function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const u = () => setOn(navigator.onLine);
    u();
    window.addEventListener("online", u);
    window.addEventListener("offline", u);
    return () => {
      window.removeEventListener("online", u);
      window.removeEventListener("offline", u);
    };
  }, []);
  return on;
}

function jam(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", hour: "2-digit", minute: "2-digit" });
}

/**
 * Lives in the main layout. Sends queued entries whenever there is a chance
 * (app opened, back to the foreground, signal back, every minute while some
 * wait), asks for Background Sync where the browser has it, keeps the saved
 * copies of this week's pages fresh, and says so when the app is offline.
 */
export function OfflineSync({ pemilik }: { pemilik: string }) {
  const router = useRouter();
  const online = useOnline();
  const { list } = useAntrean(pemilik);
  const [tersimpan, setTersimpan] = useState<string | null>(null);
  const [kabar, setKabar] = useState("");
  const kirimRef = useRef<() => void>(() => {});

  const selesai = useCallback(
    (n: number) => {
      if (!n) return;
      setKabar(n === 1 ? "1 kegiatan terkirim." : `${n} kegiatan terkirim.`);
      setTimeout(() => setKabar(""), 4000);
      router.refresh();
      hangatkan(true);
    },
    [router],
  );

  kirimRef.current = () => {
    if (!navigator.onLine || typeof indexedDB === "undefined") return;
    kirimSemua({ pemilik })
      .then((r) => {
        kabariAntrean();
        selesai(r.terkirim);
      })
      .catch(() => {});
  };

  useEffect(() => {
    setTersimpan(waktuTersimpan());
    kirimRef.current();
    hangatkan();
    const coba = () => {
      if (document.visibilityState !== "visible") return;
      kirimRef.current();
      hangatkan();
    };
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "ANTREAN_TERKIRIM") selesai(e.data.n);
    };
    window.addEventListener("online", coba);
    document.addEventListener("visibilitychange", coba);
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => {
      window.removeEventListener("online", coba);
      document.removeEventListener("visibilitychange", coba);
      navigator.serviceWorker?.removeEventListener("message", onMsg);
    };
  }, [selesai]);

  const menunggu = (list ?? []).filter((e) => e.status === "menunggu" || e.status === "mengirim" || e.status === "login").length;
  useEffect(() => {
    if (!menunggu) return;
    mintaKirimLatar();
    const t = setInterval(() => document.visibilityState === "visible" && kirimRef.current(), COBA_TIAP_MS);
    return () => clearInterval(t);
  }, [menunggu]);

  if (kabar) {
    return (
      <p role="status" className="animate-dissolve mb-4 flex items-center gap-2 rounded-2xl bg-mint px-4 py-2.5 text-sm font-semibold text-teal-700 print:hidden">
        <CekIcon /> {kabar}
      </p>
    );
  }
  if (tersimpan !== null && online) {
    return (
      <div role="status" className="animate-dissolve mb-4 flex items-center gap-3 rounded-2xl bg-mint px-4 py-2.5 text-sm text-teal-700 print:hidden">
        <span className="min-w-0 flex-1">Kamu online lagi. Yang tampil masih data tersimpan.</span>
        <button type="button" onClick={() => window.location.reload()} className="shrink-0 rounded-full bg-teal px-3 py-1.5 text-xs font-bold text-white">
          Muat data terbaru
        </button>
      </div>
    );
  }
  if (tersimpan !== null || !online) {
    return (
      <div role="status" className="animate-dissolve mb-4 flex items-start gap-3 rounded-2xl bg-teal px-4 py-3 text-sm text-white print:hidden">
        <OfflineIcon />
        <p className="min-w-0 flex-1 leading-snug">
          <span className="block font-bold">Kamu sedang offline</span>
          <span className="block text-white/80">
            {tersimpan ? `Menampilkan data tersimpan (${jam(tersimpan)}), hanya untuk dilihat. ` : ""}
            Kegiatan baru tetap bisa dicatat dan dikirim otomatis saat ada sinyal.
          </span>
        </p>
      </div>
    );
  }
  return null;
}

const LABEL: Record<EntriAntre["status"], string> = {
  menunggu: "Menunggu dikirim",
  mengirim: "Mengirim…",
  gagal: "Gagal dikirim",
  konflik: "Perlu dicek",
  login: "Perlu masuk lagi",
};

const WARNA: Record<EntriAntre["status"], string> = {
  menunggu: "bg-teal-50 text-teal",
  mengirim: "bg-mint text-teal-700",
  gagal: "bg-blush text-teal-700",
  konflik: "bg-blush text-teal-700",
  login: "bg-blush text-teal-700",
};

/**
 * Beranda card: every entry still on this phone, with its status and what
 * the intern can do about it. Hidden when the queue is empty.
 */
export function AntreanKirim({ pemilik }: { pemilik: string }) {
  const router = useRouter();
  const { list } = useAntrean(pemilik);
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const [latar, setLatar] = useState(true);
  useEffect(() => setLatar(adaKirimLatar()), []);

  if (!list?.length) return null;

  async function kirim() {
    setBusy(true);
    try {
      const r = await kirimSemua({ pemilik, paksa: true });
      if (r.terkirim) router.refresh();
    } catch {}
    kabariAntrean();
    setBusy(false);
  }

  async function ubahStatus(e: EntriAntre, patch: Partial<EntriAntre>) {
    await simpanAntrean({ ...e, ...patch, status: "menunggu", pesan: "", berikutnya: 0, percobaan: 0 });
    kabariAntrean();
    if (navigator.onLine) kirim();
  }

  async function buang(e: EntriAntre) {
    const fotos = e.fotos.length ? ` dan ${e.fotos.length} fotonya` : "";
    if (!confirm(`Hapus kegiatan ini${fotos} dari HP? Yang belum terkirim akan hilang.`)) return;
    await hapusAntrean(e.key);
    kabariAntrean();
  }

  return (
    <section className="card mb-4 overflow-hidden lg:mb-6" aria-labelledby="antrean-judul">
      <div className="flex items-center gap-3 border-b border-teal/10 px-5 py-3.5">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-salmon/20 text-salmon-700">
          <UploadIcon />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="antrean-judul" className="font-bold text-teal">
            {list.length} kegiatan belum terkirim
          </h2>
          <p className="text-xs text-muted">
            {online
              ? "Tersimpan di HP ini dan dikirim otomatis."
              : latar
                ? "Tersimpan di HP ini. Dikirim otomatis saat ada sinyal, meski JAM ditutup."
                : "Tersimpan di HP ini. Buka JAM lagi saat ada sinyal supaya terkirim."}
          </p>
        </div>
        {online && (
          <button type="button" onClick={kirim} disabled={busy} className="shrink-0 rounded-full bg-teal px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60">
            {busy ? "Mengirim…" : "Kirim sekarang"}
          </button>
        )}
      </div>
      <ul className="divide-y divide-teal/10">
        {list.map((e) => (
          <li key={e.key} className="animate-dissolve space-y-2 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-teal">{tanggalPendek(e.data.tanggal)}</span>
              {e.data.jam_mulai && (
                <span className="text-xs text-muted">
                  {e.data.jam_mulai}
                  {e.data.jam_selesai ? `–${e.data.jam_selesai}` : ""}
                </span>
              )}
              <span className={`chip px-2.5 py-1 text-[11px] font-bold ${WARNA[e.status]}`}>{LABEL[e.status]}</span>
              {e.op === "ubah" && <span className="text-[11px] font-semibold text-muted">perubahan</span>}
            </div>
            <p className="line-clamp-2 text-sm text-ink">{e.data.uraian}</p>
            {e.fotos.length > 0 && <p className="text-xs text-muted">{e.fotos.length} foto menunggu diunggah</p>}
            {e.pesan && <p className="rounded-xl bg-blush/60 px-3 py-2 text-xs font-medium text-teal-700">{e.pesan}</p>}

            {e.status === "konflik" && !e.terhapus && e.server && (
              <div className="rounded-xl bg-teal-50 px-3 py-2 text-xs text-teal-700">
                <span className="font-semibold">Versi di server:</span> <span className="line-clamp-2">{e.server.uraian}</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-0.5">
              {e.status === "konflik" && !e.terhapus && (
                <>
                  <button type="button" className="chip bg-teal px-3 py-1.5 text-xs text-white" onClick={() => ubahStatus(e, { timpa: true })}>
                    Pakai versiku
                  </button>
                  <button type="button" className="chip bg-teal-50 px-3 py-1.5 text-xs text-teal" onClick={async () => {
                      if (e.fotos.length && !confirm(`${e.fotos.length} foto yang belum terkirim ikut dibuang. Lanjut?`)) return;
                      await hapusAntrean(e.key);
                      kabariAntrean();
                      router.refresh();
                    }}>
                    Pakai versi server
                  </button>
                </>
              )}
              {e.status === "konflik" && e.terhapus && (
                <button type="button" className="chip bg-teal px-3 py-1.5 text-xs text-white" onClick={() => ubahStatus(e, { op: "baru", key: idBaru(), base: "", terhapus: false, tersimpan: false }).then(() => hapusAntrean(e.key))}>
                  Simpan sebagai kegiatan baru
                </button>
              )}
              {(e.status === "gagal" || e.status === "login") && (
                <button type="button" className="chip bg-teal px-3 py-1.5 text-xs text-white" onClick={() => ubahStatus(e, {})}>
                  Coba lagi
                </button>
              )}
              {e.status === "login" && (
                <Link href="/" className="chip bg-teal-50 px-3 py-1.5 text-xs text-teal">Masuk lagi</Link>
              )}
              {e.status !== "mengirim" && !e.tersimpan && !e.terhapus && (
                <Link
                  href={e.op === "baru" ? `/kegiatan/baru?antrean=${encodeURIComponent(e.key)}&minggu=${mondayOf(e.data.tanggal)}` : `/kegiatan/${encodeURIComponent(e.key)}`}
                  className="chip bg-teal-50 px-3 py-1.5 text-xs text-teal"
                >
                  Ubah
                </Link>
              )}
              {e.status !== "mengirim" && (
                <button type="button" className="chip px-3 py-1.5 text-xs text-salmon-700 hover:bg-blush/50" onClick={() => buang(e)}>
                  Hapus
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UploadIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9a4 4 0 0 1 0 8" />
      <path d="M12 12v8M9 15l3-3 3 3" />
    </svg>
  );
}

function OfflineIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0">
      <path d="M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8M5 12.6a10 10 0 0 1 3-1.8M16.5 11.3a10 10 0 0 1 2.5 1.3M8.5 16.4a5 5 0 0 1 7 0M12 20h.01M3 3l18 18" />
    </svg>
  );
}

function CekIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
