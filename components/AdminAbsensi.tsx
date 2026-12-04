"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, Marker, Polygon, LeafletMouseEvent } from "leaflet";
import { diDalam, jarakKeArea, type Titik } from "@/lib/absensi/geo";
import { NAMA_HARI, type Shift } from "@/lib/absensi/jadwal";

async function simpan(body: Record<string, unknown>) {
  const r = await fetch("/api/admin/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!r?.ok) {
    alert((await r?.json().catch(() => ({})))?.error ?? "Gagal menyimpan");
    return false;
  }
  return true;
}

/** Closest edge to insert a new corner into (so a click on the map extends the nearest side). */
function sisiTerdekat(poli: Titik[], p: Titik): number {
  let best = 0;
  let min = Infinity;
  for (let i = 0; i < poli.length; i++) {
    const a = poli[i];
    const b = poli[(i + 1) % poli.length];
    const d = jarakKeArea(p, [a, b, a]);
    if (d < min) {
      min = d;
      best = i + 1;
    }
  }
  return best;
}

/**
 * Map editor for the attendance area. Drag the white dots to move corners, tap the
 * map to add a corner on the nearest side, tap a dot then "Hapus titik" to remove it.
 */
export function EditorArea({ instalasi, area: awal }: { instalasi: string; area: Titik[] }) {
  const router = useRouter();
  const el = useRef<HTMLDivElement>(null);
  const peta = useRef<{ map: LMap; poly: Polygon; markers: Marker[]; me?: Marker } | null>(null);
  const [area, setArea] = useState<Titik[]>(awal);
  const [pilih, setPilih] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [uji, setUji] = useState("");
  const berubah = JSON.stringify(area) !== JSON.stringify(awal);

  useEffect(() => setArea(awal), [awal]);

  // Create the map once.
  useEffect(() => {
    let batal = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (batal || !el.current || peta.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 20,
        maxNativeZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const poly = L.polygon(awal, { color: "#e11d48", weight: 3, fillColor: "#f98e6e", fillOpacity: 0.15 }).addTo(map);
      map.fitBounds(poly.getBounds(), { padding: [20, 20] });
      map.on("click", (e: LeafletMouseEvent) => {
        const p: Titik = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
        setArea((a) => {
          const i = sisiTerdekat(a, p);
          return [...a.slice(0, i), p, ...a.slice(i)];
        });
        setPilih(null);
      });
      peta.current = { map, poly, markers: [] };
    })();
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    peta.current?.map.remove();
    peta.current = null;
  }, []);

  // Redraw the polygon and the corner dots whenever the area changes.
  useEffect(() => {
    (async () => {
      const L = (await import("leaflet")).default;
      const p = peta.current;
      if (!p) return setTimeout(() => setArea((a) => [...a]), 200);
      p.poly.setLatLngs(area);
      p.markers.forEach((m) => m.remove());
      p.markers = area.map((t, i) => {
        const m = L.marker(t, {
          draggable: true,
          icon: L.divIcon({
            className: "",
            html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:${i === pilih ? "#f98e6e" : "#fff"};border:3px solid #e11d48;box-shadow:0 1px 3px #0005"></span>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
          }),
          keyboard: false,
        }).addTo(p.map);
        m.on("click", () => setPilih(i));
        m.on("drag", () => {
          const ll = m.getLatLng();
          const next = [...area];
          next[i] = [ll.lat, ll.lng];
          p.poly.setLatLngs(next);
        });
        m.on("dragend", () => {
          const ll = m.getLatLng();
          setArea((a) => a.map((x, j) => (j === i ? [+ll.lat.toFixed(6), +ll.lng.toFixed(6)] : x)));
        });
        return m;
      });
    })();
  }, [area, pilih]);

  function ujiLokasi() {
    setUji("Mencari lokasi…");
    navigator.geolocation?.getCurrentPosition(
      async (pos) => {
        const t: Titik = [pos.coords.latitude, pos.coords.longitude];
        const dalam = diDalam(t, area);
        setUji(dalam ? `Lokasi Anda DI DALAM area (±${Math.round(pos.coords.accuracy)} m).` : `Lokasi Anda di LUAR area, sekitar ${Math.round(jarakKeArea(t, area))} m (±${Math.round(pos.coords.accuracy)} m).`);
        const L = (await import("leaflet")).default;
        const p = peta.current;
        if (!p) return;
        p.me?.remove();
        p.me = L.marker(t, { icon: L.divIcon({ className: "", html: '<span style="display:block;width:16px;height:16px;border-radius:50%;background:#0f4953;border:3px solid #fff;box-shadow:0 0 0 2px #0f4953"></span>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(p.map);
        p.map.panTo(t);
      },
      () => setUji("Lokasi tidak terbaca. Izinkan lokasi di browser."),
      { enableHighAccuracy: true, timeout: 20000 },
    );
  }

  return (
    <div className="space-y-2">
      <div ref={el} className="isolate z-0 h-72 overflow-hidden rounded-xl border border-teal/20 lg:h-96" role="application" aria-label="Peta area absensi" />
      <p className="text-xs text-muted">Geser titik putih untuk memindah sudut. Ketuk peta untuk menambah titik di sisi terdekat. Ketuk titik lalu &ldquo;Hapus titik&rdquo; untuk membuangnya. {area.length} titik.</p>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn-primary py-2"
          disabled={busy || !berubah || area.length < 3}
          onClick={async () => {
            setBusy(true);
            if (await simpan({ instalasi, area })) router.refresh();
            setBusy(false);
          }}
        >
          {busy ? "Menyimpan…" : "Simpan area"}
        </button>
        <button className="btn-ghost py-2" disabled={pilih === null || area.length <= 3} onClick={() => { setArea((a) => a.filter((_, j) => j !== pilih)); setPilih(null); }}>Hapus titik</button>
        <button className="btn-ghost py-2" disabled={!berubah} onClick={() => { setArea(awal); setPilih(null); }}>Batalkan</button>
        <button className="btn-ghost py-2" onClick={ujiLokasi}>Uji lokasi saya</button>
      </div>
      {uji && <p className="rounded-xl bg-teal-50 p-2.5 text-sm text-teal" role="status">{uji}</p>}
    </div>
  );
}

/** Shift hours. Changes apply to new check-ins only: past rows keep the schedule they were made with. */
export function EditorShift({ instalasi, shift: awal, hariKerja }: { instalasi: string; shift: Shift[]; hariKerja: number | null }) {
  const router = useRouter();
  const [list, setList] = useState<Shift[]>(awal);
  const [hk, setHk] = useState(hariKerja ? String(hariKerja) : "");
  const [busy, setBusy] = useState(false);
  useEffect(() => setList(awal), [awal]);
  const ubah = (i: number, patch: Partial<Shift>) => setList((l) => l.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {list.map((s, i) => (
          <li key={i} className="grid grid-cols-2 items-end gap-2 rounded-xl bg-mint-50 p-2.5">
            <label className="col-span-2 text-xs font-semibold text-muted">Nama
              <input value={s.nama} onChange={(e) => ubah(i, { nama: e.target.value, ...(awal[i] ? {} : { kode: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-") }) })} className="field mt-1 py-1.5" maxLength={30} />
            </label>
            <label className="text-xs font-semibold text-muted">Masuk
              <input type="time" value={s.masuk} onChange={(e) => ubah(i, { masuk: e.target.value })} className="field mt-1 py-1.5" />
            </label>
            <label className="text-xs font-semibold text-muted">Pulang
              <input type="time" value={s.pulang} onChange={(e) => ubah(i, { pulang: e.target.value })} className="field mt-1 py-1.5" />
            </label>
            <label className="col-span-2 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={s.aktif} onChange={(e) => ubah(i, { aktif: e.target.checked })} /> Aktif
              {s.pulang && s.masuk && s.pulang <= s.masuk && <span className="text-muted">· lewat tengah malam, dihitung satu sesi</span>}
              {!awal[i] && <button type="button" className="ml-auto text-salmon-700 underline" onClick={() => setList((l) => l.filter((_, j) => j !== i))}>Buang</button>}
            </label>
            <JamPerHari s={s} ubah={(hari) => ubah(i, { hari })} />
          </li>
        ))}
      </ul>
      <button type="button" className="text-sm font-semibold text-teal underline" onClick={() => setList((l) => [...l, { kode: "", nama: "", masuk: "07:00", pulang: "14:00", aktif: true }])}>+ Tambah shift</button>
      <label className="block text-xs font-semibold text-muted">Hari kerja untuk rekap (hari tanpa absen dihitung alpa)
        <select value={hk} onChange={(e) => setHk(e.target.value)} className="field mt-1 py-2">
          <option value="">Ikut pengaturan umum</option>
          <option value="5">Senin–Jumat</option>
          <option value="6">Senin–Sabtu</option>
          <option value="7">Setiap hari (shift bergilir)</option>
        </select>
      </label>
      <p className="text-xs text-muted">Perubahan jam berlaku untuk absen berikutnya. Absen yang sudah tercatat tetap memakai jadwal saat itu.</p>
      <button
        className="btn-primary w-full py-2"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          if (await simpan({ instalasi, shift: list, hari_kerja: hk ? Number(hk) : null })) router.refresh();
          setBusy(false);
        }}
      >
        {busy ? "Menyimpan…" : "Simpan shift"}
      </button>
    </div>
  );
}

/** Different hours on some weekdays (e.g. Normal: Jumat 07.30–11.30, Sabtu 07.00–12.30). */
function JamPerHari({ s, ubah }: { s: Shift; ubah: (hari: Shift["hari"]) => void }) {
  const hari = s.hari ?? {};
  const kunci = Object.keys(hari).sort();
  const bebas = NAMA_HARI.map((_, k) => String(k)).filter((k) => !hari[k]);
  const set = (k: string, v: { masuk: string; pulang: string } | null) => {
    const baru = { ...hari };
    if (v) baru[k] = v;
    else delete baru[k];
    ubah(baru);
  };
  return (
    <div className="col-span-2 space-y-1.5">
      {kunci.map((k) => (
        <div key={k} className="grid grid-cols-[1fr_1fr_auto] items-center gap-1.5 rounded-lg bg-white/60 p-1.5 text-xs">
          <select
            value={k}
            onChange={(e) => { const v = hari[k]; const baru = { ...hari }; delete baru[k]; baru[e.target.value] = v; ubah(baru); }}
            className="field col-span-2 py-1.5 text-xs"
            aria-label="Hari"
          >
            {NAMA_HARI.map((n, j) => (String(j) === k || !hari[String(j)]) && <option key={j} value={String(j)}>{n}</option>)}
          </select>
          <button type="button" className="px-1 text-salmon-700" onClick={() => set(k, null)} aria-label={`Hapus jam ${NAMA_HARI[Number(k)]}`}>✕</button>
          <input type="time" value={hari[k].masuk} onChange={(e) => set(k, { ...hari[k], masuk: e.target.value })} className="field py-1.5" aria-label={`Masuk ${NAMA_HARI[Number(k)]}`} />
          <input type="time" value={hari[k].pulang} onChange={(e) => set(k, { ...hari[k], pulang: e.target.value })} className="field py-1.5" aria-label={`Pulang ${NAMA_HARI[Number(k)]}`} />
        </div>
      ))}
      {bebas.length > 0 && (
        <button type="button" className="text-xs font-semibold text-teal underline" onClick={() => set(bebas.includes("4") ? "4" : bebas[0], { masuk: s.masuk, pulang: s.pulang })}>
          + Jam berbeda di hari tertentu
        </button>
      )}
    </div>
  );
}

/** Rename the current installation, or start a new one (it gets the default area and shifts to edit). */
export function KelolaInstalasi({ instalasi, nama, daftar }: { instalasi: string; nama: string; daftar: { kode: string; nama: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-3">
      {daftar.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih instalasi">
          {daftar.map((i) => (
            <a key={i.kode} href={`/admin?instalasi=${i.kode}#absensi`} className={`chip px-3 py-1.5 text-xs ${i.kode === instalasi ? "bg-teal text-white" : "bg-teal-50 text-teal"}`}>{i.nama}</a>
          ))}
        </div>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (await simpan({ instalasi, nama: new FormData(e.currentTarget).get("nama") })) router.refresh();
          setBusy(false);
        }}
      >
        <label className="flex-1 text-xs font-semibold text-muted">Nama instalasi ({instalasi})
          <input name="nama" defaultValue={nama} placeholder="Mis. Instalasi Diklat" className="field mt-1 py-2" maxLength={60} />
        </label>
        <button className="btn-ghost py-2" disabled={busy}>Simpan</button>
      </form>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-teal">+ Instalasi baru</summary>
        <form
          className="mt-2 space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const kode = String(f.get("kode") ?? "").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
            setBusy(true);
            if (await simpan({ instalasi: kode, nama: f.get("nama") })) location.href = `/admin?instalasi=${kode}#absensi`;
            setBusy(false);
          }}
        >
          <input name="nama" required placeholder="Nama, mis. Instalasi Rawat Inap" className="field py-2" maxLength={60} />
          <input name="kode" required pattern="[a-zA-Z0-9-]{2,40}" placeholder="Kode singkat, mis. rawat-inap" className="field py-2" />
          <p className="text-xs text-muted">Instalasi baru mendapat area dan shift awal yang bisa langsung diubah. Lalu atur anak magang dan pembimbingnya ke instalasi ini di daftar Pengguna.</p>
          <button className="btn-primary w-full py-2" disabled={busy}>Buat instalasi</button>
        </form>
      </details>
    </div>
  );
}
