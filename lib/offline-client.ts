"use client";
import { ANTREAN_SYNC_TAG } from "./antrean-core";

// Browser-side helpers for offline mode. The service worker (lib/sw-template.js)
// keeps copies of this week's pages; the queue lives in lib/antrean-core.js.

export const EVENT_ANTREAN = "jam:antrean";
const HANGAT_KEY = "jam_hangat_pada";
const HANGAT_GAP_MS = 20 * 60 * 1000;

/** When this page is the saved copy served without signal: the time it was saved, else null. */
export function waktuTersimpan(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.querySelector('meta[name="jam-offline"]');
  return m ? m.getAttribute("content") || "" : null;
}

/** Today in Indonesian local time (YYYY-MM-DD), like lib/week.ts on the server. */
export function hariIniLokal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

/** Asks the service worker to refresh its saved copies of this week's pages. */
export function hangatkan(force = false) {
  if (typeof navigator === "undefined" || !navigator.onLine) return;
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return;
  try {
    const last = Number(localStorage.getItem(HANGAT_KEY) || 0);
    if (!force && Date.now() - last < HANGAT_GAP_MS) return;
    localStorage.setItem(HANGAT_KEY, String(Date.now()));
  } catch {}
  sw.postMessage({ type: "HANGATKAN" });
}

/** Asks Chrome/Android to send the queue in the background once signal is back. */
export async function mintaKirimLatar() {
  try {
    const reg = await navigator.serviceWorker?.ready;
    const sync = (reg as ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } })?.sync;
    if (sync) await sync.register(ANTREAN_SYNC_TAG);
  } catch {}
}

export function adaKirimLatar(): boolean {
  return typeof window !== "undefined" && "SyncManager" in window;
}

/** Tells the app the queue changed (same tab; other tabs hear the BroadcastChannel). */
export function kabariAntrean() {
  window.dispatchEvent(new Event(EVENT_ANTREAN));
}

/** Keeps queued photos and saved pages from being cleared when the phone is low on space. */
export function mintaPenyimpananTetap() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {}
}
