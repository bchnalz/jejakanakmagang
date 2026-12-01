"use client";
import { useEffect, useState } from "react";

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

export function PushToggle({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !key) {
        setState(ios && !standalone ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
  }, [key]);

  async function enable() {
    setState("loading");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
    const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key!) });
    const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
    setState(r.ok ? "on" : "off");
  }

  async function disable() {
    setState("loading");
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setState("off");
  }

  const msg: Record<State, string> = {
    loading: "Memeriksa notifikasi…",
    unsupported: "Browser ini belum mendukung notifikasi.",
    "ios-install": "Di iPhone: tap Bagikan → Tambahkan ke Layar Utama, lalu buka JAM dari sana untuk menyalakan notifikasi.",
    denied: "Notifikasi diblokir. Izinkan lewat pengaturan browser.",
    off: "Notifikasi di perangkat ini mati.",
    on: "Notifikasi di perangkat ini menyala.",
  };

  if (compact) {
    if (state !== "off") return null;
    return (
      <button onClick={enable} className="chip bg-salmon px-3 py-1.5 text-ink">🔔 Nyalakan notifikasi</button>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted">{msg[state]}</p>
      {state === "off" && <button onClick={enable} className="btn-accent shrink-0 py-2">Nyalakan</button>}
      {state === "on" && <button onClick={disable} className="btn-ghost shrink-0 py-2">Matikan</button>}
    </div>
  );
}
