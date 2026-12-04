"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { menitTeks } from "@/lib/absensi/rekap";

// Beranda card: "Geser untuk Masuk" / "Geser untuk Pulang".
// The phone only reads GPS; the server decides whether the point is inside the area.
// Without signal the slide is kept on this phone (time + location at the moment
// of sliding) and sent as soon as the app is online again.

type ShiftOpsi = { kode: string; nama: string; masuk: string; pulang: string };
type Sesi = { id: string; tanggal: string; shift: string; masuk_pada: string | null; pulang_pada: string | null; jadwal_masuk: string | null; jadwal_pulang: string | null; terlambat_menit: number; pulang_cepat_menit: number };
type Antre = { id: string; pemilik: string; jenis: "masuk" | "pulang"; shift?: string; lat: number; lng: number; akurasi: number; waktu: string; sesi_id?: string };

const KUNCI = "jam_absen_antrean";
const jam = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".") : "";

function bacaAntre(pemilik: string): Antre[] {
  try {
    return (JSON.parse(localStorage.getItem(KUNCI) || "[]") as Antre[]).filter((a) => a.pemilik === pemilik);
  } catch {
    return [];
  }
}
function tulisAntre(pemilik: string, list: Antre[]) {
  try {
    const lain = (JSON.parse(localStorage.getItem(KUNCI) || "[]") as Antre[]).filter((a) => a.pemilik !== pemilik);
    localStorage.setItem(KUNCI, JSON.stringify([...lain, ...list]));
  } catch {}
}

function ambilLokasi(): Promise<GeolocationPosition> {
  return new Promise((ok, gagal) => {
    if (!navigator.geolocation) return gagal(new Error("HP ini tidak mendukung lokasi."));
    navigator.geolocation.getCurrentPosition(ok, (e) => {
      gagal(
        new Error(
          e.code === e.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Izinkan lokasi untuk JAM di pengaturan browser/HP, lalu coba lagi."
            : e.code === e.TIMEOUT
              ? "Lokasi belum ketemu. Pastikan GPS menyala, lalu geser lagi."
              : "Lokasi tidak terbaca. Nyalakan GPS lalu coba lagi.",
        ),
      );
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
}

class Jaringan extends Error {}

async function kirim(body: Record<string, unknown>) {
  let r: Response;
  try {
    r = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Jaringan("Tidak ada sinyal");
  }
  const j = await r.json().catch(() => ({}));
  if (r.status >= 500 && r.status !== 503) throw new Jaringan(j.error ?? "Server sibuk");
  if (!r.ok) throw new Error(j.error ?? "Gagal menyimpan absen");
  return j as { absen: Sesi };
}

export function AbsenGeser({
  pemilik,
  shifts,
  saran,
  sesi,
  selesai,
  keterangan,
  lupaPulang,
}: {
  pemilik: string;
  shifts: ShiftOpsi[];
  saran: string;
  /** Open session (checked in, not out yet). */
  sesi: Sesi | null;
  /** Today's finished session, if any. */
  selesai: Sesi | null;
  /** E.g. "Izin hari ini" — replaces the slider. */
  keterangan?: string;
  /** Date of an earlier session that never got a check-out. */
  lupaPulang?: string | null;
}) {
  const router = useRouter();
  const [shift, setShift] = useState(sesi?.shift || saran);
  const [antre, setAntre] = useState<Antre[]>([]);
  const [proses, setProses] = useState("");
  const [pesan, setPesan] = useState<{ teks: string; jenis: "ok" | "galat" | "info" } | null>(null);
  const mengirim = useRef(false);

  const segarkan = useCallback(() => setAntre(bacaAntre(pemilik)), [pemilik]);

  const kirimAntrean = useCallback(async () => {
    if (mengirim.current) return;
    mengirim.current = true;
    let berubah = false;
    try {
      for (const a of bacaAntre(pemilik)) {
        try {
          await kirim({ jenis: a.jenis, shift: a.shift, lat: a.lat, lng: a.lng, akurasi: a.akurasi, offline: true, waktu: a.waktu, sesi_id: a.sesi_id });
          berubah = true;
          setPesan({ teks: `Absen ${a.jenis} pukul ${jam(a.waktu)} yang tersimpan tanpa sinyal sudah terkirim.`, jenis: "ok" });
        } catch (e) {
          if (e instanceof Jaringan) break;
          setPesan({ teks: `Absen ${a.jenis} pukul ${jam(a.waktu)} yang tersimpan ditolak: ${(e as Error).message}`, jenis: "galat" });
          berubah = true;
        }
        tulisAntre(pemilik, bacaAntre(pemilik).filter((x) => x.id !== a.id));
      }
    } finally {
      mengirim.current = false;
      segarkan();
      if (berubah) router.refresh();
    }
  }, [pemilik, router, segarkan]);

  useEffect(() => {
    segarkan();
    kirimAntrean();
    const on = () => kirimAntrean();
    window.addEventListener("online", on);
    document.addEventListener("visibilitychange", on);
    return () => {
      window.removeEventListener("online", on);
      document.removeEventListener("visibilitychange", on);
    };
  }, [kirimAntrean, segarkan]);

  useEffect(() => {
    if (sesi?.shift) setShift(sesi.shift);
  }, [sesi?.shift]);

  const antreMasuk = antre.find((a) => a.jenis === "masuk");
  const antrePulang = antre.find((a) => a.jenis === "pulang");
  const mode: "masuk" | "pulang" | "selesai" = antrePulang
    ? "selesai"
    : sesi || antreMasuk
      ? "pulang"
      : selesai
        ? "selesai"
        : "masuk";
  const s = shifts.find((x) => x.kode === (sesi?.shift || shift));

  async function geser() {
    setPesan(null);
    setProses("Mencari lokasimu…");
    let pos: GeolocationPosition;
    try {
      pos = await ambilLokasi();
    } catch (e) {
      setProses("");
      setPesan({ teks: (e as Error).message, jenis: "galat" });
      return false;
    }
    const data = {
      jenis: mode === "pulang" ? "pulang" : "masuk",
      shift,
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      akurasi: pos.coords.accuracy,
    } as const;
    setProses("Menyimpan…");
    const waktu = new Date().toISOString();
    try {
      if (!navigator.onLine) throw new Jaringan("offline");
      const r = await kirim({ ...data, sesi_id: sesi?.id });
      setProses("");
      const a = r.absen;
      setPesan({
        teks:
          data.jenis === "masuk"
            ? `Masuk tercatat pukul ${jam(a.masuk_pada)}${a.terlambat_menit ? `, terlambat ${menitTeks(a.terlambat_menit)}` : ", tepat waktu"}.`
            : `Pulang tercatat pukul ${jam(a.pulang_pada)}. Hati-hati di jalan!`,
        jenis: "ok",
      });
      router.refresh();
      return true;
    } catch (e) {
      setProses("");
      if (e instanceof Jaringan) {
        const item: Antre = { id: crypto.randomUUID(), pemilik, ...data, waktu, sesi_id: sesi?.id };
        tulisAntre(pemilik, [...bacaAntre(pemilik), item]);
        segarkan();
        setPesan({ teks: `Tidak ada sinyal. Absen ${data.jenis} pukul ${jam(waktu)} disimpan di HP dan dikirim otomatis saat ada internet.`, jenis: "info" });
        return true;
      }
      setPesan({ teks: (e as Error).message, jenis: "galat" });
      return false;
    }
  }

  const belumWaktunyaPulang = mode === "pulang" && sesi?.jadwal_pulang && Date.now() < new Date(sesi.jadwal_pulang).getTime();

  return (
    <section className="card mb-4 p-4 lg:p-5" aria-labelledby="absen-judul">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="absen-judul" className="font-bold text-teal">Hari ini</h2>
        <span suppressHydrationWarning className="text-xs font-semibold text-muted">{new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" })}</span>
      </div>

      {lupaPulang && (
        <p className="mb-3 rounded-xl bg-blush p-3 text-sm">
          Kamu belum absen pulang untuk {new Date(`${lupaPulang}T12:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}.{" "}
          <Link href={`/absensi?ajukan=koreksi&tanggal=${lupaPulang}`} className="font-semibold text-salmon-700 underline underline-offset-2">Ajukan koreksi</Link>
        </p>
      )}

      {keterangan ? (
        <p className="rounded-xl bg-teal-50 p-3 text-sm font-semibold text-teal">{keterangan}</p>
      ) : (
        <>
          {mode === "masuk" && shifts.length === 1 && (
            <p className="mb-3 text-sm text-muted">
              Shift <span className="font-bold text-teal">{shifts[0].nama}</span> · masuk {shifts[0].masuk.replace(":", ".")}, pulang {shifts[0].pulang.replace(":", ".")}
            </p>
          )}
          {mode === "masuk" && shifts.length > 1 && (
            <div className="mb-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Shift">
              {shifts.map((x) => (
                <button
                  key={x.kode}
                  type="button"
                  role="radio"
                  aria-checked={shift === x.kode}
                  onClick={() => setShift(x.kode)}
                  className={`chip px-3 py-1.5 text-xs ${shift === x.kode ? "bg-teal text-white" : "bg-teal-50 text-teal"}`}
                >
                  {x.nama}<span className="ml-1 font-normal opacity-80">{x.masuk.replace(":", ".")}–{x.pulang.replace(":", ".")}</span>
                </button>
              ))}
            </div>
          )}

          {mode !== "masuk" && (
            <dl className="mb-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-mint-50 p-2.5">
                <dt className="text-xs text-muted">Masuk {s ? `· ${s.nama}` : ""}</dt>
                <dd className="font-bold text-teal">
                  {sesi?.masuk_pada || selesai?.masuk_pada ? jam(sesi?.masuk_pada || selesai?.masuk_pada) : antreMasuk ? `${jam(antreMasuk.waktu)} ⏳` : "–"}
                  {(sesi || selesai)?.terlambat_menit ? <span className="block text-xs font-semibold text-salmon-700">terlambat {menitTeks((sesi || selesai)!.terlambat_menit)}</span> : null}
                </dd>
              </div>
              <div className="rounded-xl bg-mint-50 p-2.5">
                <dt className="text-xs text-muted">Pulang {(sesi || selesai)?.jadwal_pulang ? `· jadwal ${jam((sesi || selesai)!.jadwal_pulang)}` : s ? `· jadwal ${s.pulang.replace(":", ".")}` : ""}</dt>
                <dd className="font-bold text-teal">{selesai?.pulang_pada && mode === "selesai" && !antrePulang ? jam(selesai.pulang_pada) : antrePulang ? `${jam(antrePulang.waktu)} ⏳` : "–"}</dd>
              </div>
            </dl>
          )}

          {mode === "selesai" ? (
            <p className="rounded-xl bg-mint p-3 text-center text-sm font-semibold text-teal-700">Absen hari ini lengkap. Terima kasih! 🙌</p>
          ) : (
            <>
              {belumWaktunyaPulang && (
                <p className="mb-2 text-xs text-salmon-700">Belum jam pulang ({jam(sesi!.jadwal_pulang)}). Pulang lebih awal akan tercatat.</p>
              )}
              <Geser
                label={mode === "masuk" ? "Geser untuk Masuk" : "Geser untuk Pulang"}
                warna={mode === "masuk" ? "teal" : "salmon"}
                proses={proses}
                disabled={mode === "masuk" && !shift}
                onSelesai={geser}
              />
            </>
          )}
        </>
      )}

      {antre.length > 0 && (
        <p className="mt-2 text-xs text-muted">⏳ {antre.length} absen menunggu sinyal untuk dikirim.</p>
      )}
      {pesan && (
        <p
          role={pesan.jenis === "galat" ? "alert" : "status"}
          className={`animate-dissolve mt-3 rounded-xl p-3 text-sm ${pesan.jenis === "galat" ? "bg-blush text-ink" : pesan.jenis === "ok" ? "bg-mint text-teal-700" : "bg-teal-50 text-teal"}`}
        >
          {pesan.teks}
        </p>
      )}
    </section>
  );
}

/**
 * Slide to confirm. Drag the knob to the end (or focus it and press Enter) to run
 * onSelesai; it snaps back if released early or if onSelesai returns false.
 */
function Geser({ label, warna, proses, disabled, onSelesai }: { label: string; warna: "teal" | "salmon"; proses: string; disabled?: boolean; onSelesai: () => Promise<boolean> }) {
  const track = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState<{ start: number; max: number } | null>(null);
  const [jalan, setJalan] = useState(false);
  const KNOB = 56;
  // The knob rolls like a wheel: rotation = distance / radius. On release it springs back (overshoot = bounce).
  const PEGAS = "cubic-bezier(.34,1.56,.64,1)";
  const diam = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const putar = diam ? 0 : (x / (KNOB / 2)) * (180 / Math.PI);

  async function jalankan() {
    if (jalan || disabled) return;
    setJalan(true);
    const max = (track.current?.clientWidth ?? 300) - KNOB - 8;
    setX(max);
    if ("vibrate" in navigator) navigator.vibrate?.(30);
    const ok = await onSelesai();
    setJalan(false);
    if (!ok) setX(0);
    else setTimeout(() => setX(0), 600);
  }

  const sibuk = jalan || !!proses;
  const max = (track.current?.clientWidth ?? 300) - KNOB - 8;
  const persen = max > 0 ? x / max : 0;
  const bg = warna === "teal" ? "bg-teal" : "bg-salmon";
  const fg = warna === "teal" ? "text-white" : "text-ink";

  return (
    <div
      ref={track}
      className={`relative h-16 select-none overflow-hidden rounded-full ${warna === "teal" ? "bg-teal-50" : "bg-blush"} ${disabled ? "opacity-50" : ""}`}
      style={{ touchAction: "pan-y" }}
    >
      <div className={`absolute inset-y-1 left-1 rounded-full ${bg} opacity-30`} style={{ width: x + KNOB, transition: drag ? "none" : "width .5s cubic-bezier(.22,1,.36,1)" }} aria-hidden="true" />
      <span
        className={`pointer-events-none absolute inset-0 grid place-items-center pl-12 text-sm font-bold ${warna === "teal" ? "text-teal" : "text-salmon-700"}`}
        style={{ opacity: sibuk ? 1 : 1 - persen * 1.4 }}
        aria-hidden="true"
      >
        {proses || (sibuk ? "Menyimpan…" : `${label}  ›››`)}
      </span>
      <button
        type="button"
        aria-label={`${label}. Tekan Enter untuk konfirmasi.`}
        disabled={disabled || sibuk}
        className={`absolute left-1 top-1 grid size-14 place-items-center rounded-full ${bg} ${fg} shadow-md outline-offset-2 active:scale-95 disabled:cursor-wait`}
        style={{ transform: `translateX(${x}px)`, transition: drag ? "none" : `transform .6s ${PEGAS}`, cursor: sibuk ? "wait" : "grab" }}
        onPointerDown={(e) => {
          if (disabled || sibuk) return;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          setDrag({ start: e.clientX - x, max: (track.current?.clientWidth ?? 300) - KNOB - 8 });
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          setX(Math.max(0, Math.min(drag.max, e.clientX - drag.start)));
        }}
        onPointerUp={() => {
          if (!drag) return;
          const sampai = x >= drag.max * 0.9;
          setDrag(null);
          if (sampai) jalankan();
          else setX(0);
        }}
        onPointerCancel={() => {
          setDrag(null);
          setX(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            jalankan();
          }
        }}
      >
        <span
          className="grid place-items-center"
          style={{ transform: `rotate(${sibuk ? 0 : putar}deg)`, transition: drag ? "none" : `transform .6s ${PEGAS}` }}
          aria-hidden="true"
        >
        {sibuk ? (
          <svg className="animate-spin" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" /></svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        )}
        </span>
      </button>
    </div>
  );
}
