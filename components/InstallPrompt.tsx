"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Portal } from "./Portal";

// "Pasang JAM": invites people who use JAM in a browser tab to install it.
// Chrome/Edge/Android: the browser's own install dialog. iPhone/iPad: a short
// how-to, since Safari has no install API. Never shown inside the installed
// app; "Nanti" hides it on this device for SNOOZE_DAYS.
const KEY = "jam_install_snooze";
const SNOOZE_DAYS = 14;
export const UPDATE_EVENT = "jam:update-banner";

type BipEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global {
  interface Window {
    __jamBip?: BipEvent | null;
    __jamUpdate?: boolean;
  }
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function InstallPrompt() {
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [ready, setReady] = useState(false);
  const [updateShown, setUpdateShown] = useState(false);
  const path = usePathname();

  useEffect(() => {
    if (isStandalone()) return;
    try {
      const until = Number(localStorage.getItem(KEY) ?? 0);
      if (until > Date.now()) return;
    } catch {}

    const fromBip = () => window.__jamBip && setMode("prompt");
    fromBip();
    window.addEventListener("jam:bip", fromBip);
    if (isIos()) setMode("ios");
    const installed = () => setMode("none");
    window.addEventListener("appinstalled", installed);

    setUpdateShown(!!window.__jamUpdate);
    const onUpdate = (e: Event) => setUpdateShown((e as CustomEvent<boolean>).detail);
    window.addEventListener(UPDATE_EVENT, onUpdate);

    // Let the splash screen finish first.
    const t = setTimeout(() => setReady(true), document.documentElement.dataset.splash === "off" ? 800 : 2600);
    return () => {
      clearTimeout(t);
      window.removeEventListener("jam:bip", fromBip);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener(UPDATE_EVENT, onUpdate);
    };
  }, []);

  function snooze() {
    try {
      localStorage.setItem(KEY, String(Date.now() + SNOOZE_DAYS * 864e5));
    } catch {}
    setMode("none");
  }

  async function install() {
    const e = window.__jamBip;
    if (!e) return;
    window.__jamBip = null;
    await e.prompt().catch(() => {});
    const { outcome } = await e.userChoice.catch(() => ({ outcome: "dismissed" }));
    if (outcome === "accepted") setMode("none");
    else snooze();
  }

  if (mode === "none" || !ready || updateShown || path.startsWith("/cetak") || path.startsWith("/setup") || path.startsWith("/pustaka")) return null;
  return (
    <Portal>
      <div
        role="region"
        aria-label="Pasang aplikasi JAM"
        className="animate-dissolve fixed inset-x-3 top-[max(env(safe-area-inset-top),0.75rem)] z-50 mx-auto max-w-md print:hidden lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-auto lg:w-96"
      >
        <div className="flex items-center gap-3 rounded-2xl bg-white py-2.5 pl-2.5 pr-2 text-ink shadow-[0_12px_32px_-12px_rgba(15,73,83,0.45)] ring-1 ring-teal/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl" />
          <p className="min-w-0 flex-1 text-sm leading-snug">
            <span className="block font-bold text-teal">Pasang JAM di layar utama</span>
            {mode === "prompt" ? (
              <span className="block text-muted">Lebih cepat dibuka.</span>
            ) : (
              <span className="block text-muted">
                Ketuk{" "}
                <svg className="inline -mt-1 text-teal" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-label="Bagikan" role="img"><path d="M12 3v12M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>{" "}
                <b className="font-semibold text-ink">Bagikan</b>, lalu <b className="font-semibold text-ink">Tambah ke Layar Utama</b>.
              </span>
            )}
          </p>
          {mode === "prompt" && (
            <button type="button" onClick={install} className="btn-primary shrink-0 px-4 py-2">
              Pasang
            </button>
          )}
          <button
            type="button"
            onClick={snooze}
            aria-label="Nanti saja"
            className="grid size-9 shrink-0 place-items-center self-start rounded-full text-muted transition hover:bg-teal-50 hover:text-teal"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </div>
    </Portal>
  );
}
