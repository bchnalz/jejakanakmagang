"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHANGELOG, SEEN_KEY } from "@/lib/changelog";
import { Portal } from "./Portal";
import { UPDATE_EVENT } from "./InstallPrompt";

const CHECK_EVERY_MS = 30 * 60 * 1000;

// Registers the service worker and watches for a newer one. Each deploy ships a
// new worker (app/sw.js/route.ts); it waits until the user taps "Perbarui",
// then takes over and the page reloads. "Apa yang baru" follows (WhatsNew).
export function SwRegister() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const reloading = useRef(false);
  const path = usePathname();

  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    const sw = navigator.serviceWorker;
    let reg: ServiceWorkerRegistration | undefined;

    // First visit on this device: start at the current release, so a newcomer
    // is not greeted with "Apa yang baru" for things they never saw before.
    if (!sw.controller && CHANGELOG.length) {
      try {
        if (!localStorage.getItem(SEEN_KEY)) localStorage.setItem(SEEN_KEY, CHANGELOG[0].id);
      } catch {}
    }

    // Only an update counts: on a first install there is no controller yet.
    const offer = (w: ServiceWorker | null) => {
      if (w && sw.controller) setWaiting(w);
    };
    const track = (w: ServiceWorker | null) => {
      if (!w) return;
      w.addEventListener("statechange", () => {
        if (w.state === "installed") offer(w);
      });
    };
    const check = () => {
      if (document.visibilityState === "visible") reg?.update().catch(() => {});
    };

    sw.register("/sw.js", { updateViaCache: "none" })
      .then((r) => {
        reg = r;
        offer(r.waiting);
        track(r.installing);
        r.addEventListener("updatefound", () => track(r.installing));
      })
      .catch(() => {});

    const onControl = () => {
      if (reloading.current) window.location.reload();
    };
    sw.addEventListener("controllerchange", onControl);
    document.addEventListener("visibilitychange", check);
    const t = setInterval(check, CHECK_EVERY_MS);
    return () => {
      sw.removeEventListener("controllerchange", onControl);
      document.removeEventListener("visibilitychange", check);
      clearInterval(t);
    };
  }, []);

  // The install banner steps aside while this one is up (same spot on screen).
  const showing = !!waiting && !hidden && !path.startsWith("/cetak");
  useEffect(() => {
    window.__jamUpdate = showing;
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: showing }));
  }, [showing]);

  function update() {
    if (!waiting) return;
    setBusy(true);
    reloading.current = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
    // If the worker was already activated elsewhere, controllerchange may not fire here.
    setTimeout(() => window.location.reload(), 3000);
  }

  if (!showing) return null;
  return (
    <Portal>
      <div
        role="status"
        className="animate-dissolve fixed inset-x-3 top-[max(env(safe-area-inset-top),0.75rem)] z-50 mx-auto max-w-md print:hidden lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-auto lg:w-96"
      >
        <div className="flex items-center gap-3 rounded-2xl bg-teal py-2.5 pl-4 pr-2 text-white shadow-[0_12px_32px_-12px_rgba(15,73,83,0.6)]">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
          </span>
          <p className="min-w-0 flex-1 text-sm leading-snug">
            <span className="block font-bold">Versi baru tersedia</span>
            <span className="block text-white/75">Siap dipasang.</span>
          </p>
          <button type="button" onClick={update} disabled={busy} className="btn-accent shrink-0 px-4 py-2">
            {busy ? "Memuat…" : "Perbarui"}
          </button>
          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Nanti saja"
            className="grid size-9 shrink-0 place-items-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </div>
    </Portal>
  );
}
