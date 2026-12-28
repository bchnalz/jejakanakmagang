// Antrean kirim (offline outbox) for activity entries.
//
// Shared by the page (components/OfflineSync.tsx, KegiatanForm, AntreanKirim)
// and the service worker (lib/sw-template.js, where app/sw.js/route.ts pastes
// this file in with the `export` keywords removed). Keep it free of DOM-only
// APIs: only fetch, IndexedDB, FormData, Blob and BroadcastChannel.
//
// An entry is stored on the device first and then sent. Each entry and photo
// carries its own id, so a retry after a lost reply never makes a copy (the
// server returns the saved row). Edits carry the version they were made from;
// if the entry changed elsewhere meanwhile, the entry stops as "konflik" and
// the intern chooses what to keep.

export const ANTREAN_DB = "jam-offline";
export const ANTREAN_STORE = "antrean";
export const ANTREAN_KANAL = "jam-antrean";
export const ANTREAN_SYNC_TAG = "jam-kirim";

const LEASE_MS = 2 * 60 * 1000;
const JEDA_MIN_MS = 15 * 1000;
const JEDA_MAX_MS = 30 * 60 * 1000;

function buka() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(ANTREAN_DB, 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(ANTREAN_STORE)) r.result.createObjectStore(ANTREAN_STORE, { keyPath: "key" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function tx(mode, fn) {
  return buka().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(ANTREAN_STORE, mode);
        const out = fn(t.objectStore(ANTREAN_STORE));
        t.oncomplete = () => {
          db.close();
          resolve(out && "result" in out ? out.result : undefined);
        };
        t.onerror = t.onabort = () => {
          db.close();
          reject(t.error);
        };
      }),
  );
}

function kabari() {
  try {
    const c = new BroadcastChannel(ANTREAN_KANAL);
    c.postMessage("berubah");
    c.close();
  } catch {}
}

export function daftarAntrean() {
  return tx("readonly", (s) => s.getAll()).then((rows) => (rows || []).sort((a, b) => a.dibuat - b.dibuat));
}

export function ambilAntrean(key) {
  return tx("readonly", (s) => s.get(key));
}

export async function simpanAntrean(entry) {
  await tx("readwrite", (s) => s.put({ ...entry, diubah: Date.now() }));
  kabari();
}

export async function hapusAntrean(key) {
  await tx("readwrite", (s) => s.delete(key));
  kabari();
}

export async function kosongkanAntrean() {
  await tx("readwrite", (s) => s.clear());
  kabari();
}

/** A fresh id for an entry or photo made on this device. */
export function idBaru() {
  const r = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  return "o" + Date.now().toString(36) + r.slice(0, 16);
}

function jeda(percobaan) {
  return Math.min(JEDA_MAX_MS, JEDA_MIN_MS * 2 ** Math.max(0, percobaan - 1));
}

async function kirimJson(url, method, body, pemilik) {
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 25000) : 0;
  try {
    const r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-JAM-Pemilik": pemilik },
      body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined,
    });
    return { status: r.status, j: await r.json().catch(() => ({})) };
  } finally {
    if (t) clearTimeout(t);
  }
}

async function kirimFoto(kegiatanId, foto, pemilik) {
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 90000) : 0;
  try {
    const fd = new FormData();
    fd.append("kegiatan_id", kegiatanId);
    fd.append("id", foto.id);
    fd.append("file", foto.blob, foto.id + ".jpg");
    const r = await fetch("/api/foto", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-JAM-Pemilik": pemilik },
      body: fd,
      signal: ctl ? ctl.signal : undefined,
    });
    return { status: r.status, j: await r.json().catch(() => ({})) };
  } finally {
    if (t) clearTimeout(t);
  }
}

/**
 * Turns a reply into the entry's next state. Returns true when the step went
 * through, false when the entry has to wait or stop (already saved).
 */
async function nilai(entry, res) {
  if (res.status >= 200 && res.status < 300) return true;
  if (res.status === 401) {
    entry.status = "login";
    entry.pesan = "Masuk lagi ke JAM supaya kegiatan ini bisa dikirim.";
  } else if (res.status === 409 && res.j && res.j.konflik) {
    entry.status = "konflik";
    entry.pesan = res.j.error || "Kegiatan ini sudah diubah di tempat lain.";
    entry.server = res.j.kegiatan || null;
  } else if (res.status === 404 && entry.op === "ubah") {
    entry.status = "konflik";
    entry.pesan = "Kegiatan ini tidak ditemukan di server (mungkin sudah dihapus). Tulisan dan fotomu masih aman di HP ini.";
    entry.server = null;
    entry.terhapus = true;
  } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
    entry.status = "gagal";
    entry.pesan = (res.j && res.j.error) || "Kegiatan ini ditolak server.";
  } else {
    entry.percobaan = (entry.percobaan || 0) + 1;
    entry.status = "menunggu";
    // Show the server's own reason (e.g. Drive access needs the admin) instead
    // of a bare "busy", so a stuck photo can be traced.
    const alasan = res.j && typeof res.j.error === "string" ? res.j.error : "";
    entry.pesan = alasan
      ? /otomatis/.test(alasan) ? alasan : alasan + ". Dicoba lagi otomatis."
      : "Server sedang sibuk. Dicoba lagi otomatis.";
    entry.berikutnya = Date.now() + jeda(entry.percobaan);
  }
  await simpanAntrean(entry);
  return false;
}

/**
 * Sends one entry: the activity first, then each photo. Progress is saved
 * after every step, so an interrupted send resumes where it stopped.
 * Returns "terkirim", "menunggu" (try later) or "berhenti" (needs the intern).
 */
export async function kirimSatu(key, opsi) {
  const onLangkah = (opsi && opsi.onLangkah) || function () {};
  const entry = await ambilAntrean(key);
  if (!entry) return "terkirim";
  entry.status = "mengirim";
  entry.mulai = Date.now();
  entry.pesan = "";
  await simpanAntrean(entry);
  try {
    if (!entry.tersimpan) {
      onLangkah("Menyimpan kegiatan…");
      const body = { ...entry.data };
      let res;
      if (entry.op === "baru") {
        res = await kirimJson("/api/kegiatan", "POST", { ...body, id: entry.key }, entry.pemilik);
      } else {
        if (entry.base && !entry.timpa) body.base_diubah_pada = entry.base;
        res = await kirimJson("/api/kegiatan/" + encodeURIComponent(entry.key), "PATCH", body, entry.pemilik);
      }
      if (!(await nilai(entry, res))) return entry.status === "menunggu" ? "menunggu" : "berhenti";
      entry.tersimpan = true;
      entry.diubahServer = (res.j && res.j.kegiatan && res.j.kegiatan.diubah_pada) || "";
      await simpanAntrean(entry);
    }
    const total = entry.fotos.length;
    while (entry.fotos.length) {
      const foto = entry.fotos[0];
      onLangkah("Mengunggah foto " + (total - entry.fotos.length + 1) + " dari " + total + "…");
      const res = await kirimFoto(entry.key, foto, entry.pemilik);
      if (!(await nilai(entry, res))) return entry.status === "menunggu" ? "menunggu" : "berhenti";
      entry.fotos.shift();
      await simpanAntrean(entry);
    }
    await hapusAntrean(entry.key);
    return "terkirim";
  } catch (e) {
    // No signal, or the request timed out: keep it and try again later.
    entry.percobaan = (entry.percobaan || 0) + 1;
    entry.status = "menunggu";
    entry.pesan = "";
    entry.berikutnya = Date.now() + jeda(entry.percobaan);
    await simpanAntrean(entry);
    return "menunggu";
  }
}

function denganKunci(fn) {
  // One sender at a time across tabs and the service worker.
  if (typeof navigator !== "undefined" && navigator.locks && navigator.locks.request) {
    return navigator.locks.request("jam-antrean-kirim", { ifAvailable: true }, (lock) => (lock ? fn() : { terkirim: 0, sibuk: true }));
  }
  return fn();
}

/**
 * Sends every entry that is due. `pemilik` limits it to one account (the page
 * passes the signed-in intern; the server also refuses another account's
 * entries). `paksa` ignores the retry delay. Entries waiting for the intern
 * (gagal, konflik) are left alone.
 */
export function kirimSemua(opsi) {
  const o = opsi || {};
  return denganKunci(async () => {
    let terkirim = 0;
    const now = Date.now();
    for (const e of await daftarAntrean()) {
      if (o.pemilik && e.pemilik !== o.pemilik) continue;
      if (e.status === "gagal" || e.status === "konflik") continue;
      if (e.status === "mengirim" && now - (e.mulai || 0) < LEASE_MS) continue;
      if (!o.paksa && e.status !== "login" && e.berikutnya && e.berikutnya > now) continue;
      const hasil = await kirimSatu(e.key);
      if (hasil === "terkirim") terkirim++;
      // Lost the connection or the login: the rest would fail the same way.
      if (hasil === "menunggu") break;
      const lagi = await ambilAntrean(e.key);
      if (lagi && lagi.status === "login") break;
    }
    return { terkirim, sibuk: false };
  });
}

/** Sends one entry now (the form's own Save), waiting for any other sender first. */
export function kirimKunci(key, opsi) {
  if (typeof navigator !== "undefined" && navigator.locks && navigator.locks.request) {
    return navigator.locks.request("jam-antrean-kirim", () => kirimSatu(key, opsi));
  }
  return kirimSatu(key, opsi);
}
