"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Portal } from "./Portal";

// Keeps server-rendered pages current without a manual reload, which an
// installed PWA does not offer:
// - when the app comes back to the foreground (switching apps, unlocking the phone),
// - every `everyMs` while the page is visible (only where it is passed),
// - and by pulling the page down from the top (touch screens).
const MIN_GAP_MS = 5000;

function useRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const last = useRef(Date.now());
  const refresh = (force = false) => {
    if (!force && Date.now() - last.current < MIN_GAP_MS) return;
    // Offline the request fails and Next falls back to a full page load; the
    // saved copy (or the offline page) is already on screen, so do nothing.
    if (!navigator.onLine) return;
    last.current = Date.now();
    start(() => router.refresh());
  };
  return { refresh, pending };
}

export function LiveRefresh({ everyMs = 0, onResume = true }: { everyMs?: number; onResume?: boolean }) {
  const { refresh } = useRefresh();
  const ref = useRef(refresh);
  ref.current = refresh;

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && ref.current();
    const events = onResume ? (["focus", "pageshow"] as const) : [];
    if (onResume) document.addEventListener("visibilitychange", onShow);
    for (const e of events) window.addEventListener(e, onShow);
    const t = everyMs ? setInterval(onShow, everyMs) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      for (const e of events) window.removeEventListener(e, onShow);
      if (t) clearInterval(t);
    };
  }, [everyMs, onResume]);

  return null;
}

/** A small "Muat ulang" button for a card header. */
export function RefreshButton({ label = "Muat ulang" }: { label?: string }) {
  const { refresh, pending } = useRefresh();
  return (
    <button
      type="button"
      onClick={() => refresh(true)}
      disabled={pending}
      className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-teal transition hover:bg-teal-50 disabled:opacity-60"
    >
      <RefreshIcon spinning={pending} />
      {pending ? "Memuat…" : label}
    </button>
  );
}

function RefreshIcon({ spinning = false, size = 14 }: { spinning?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={spinning ? "animate-spin" : undefined}
    >
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

const PULL_PX = 70;

/**
 * Pull down from the top of the page to reload its data. Browsers already do
 * this in a normal tab, so it only runs when JAM is installed as an app.
 */
export function PullToRefresh() {
  const { refresh, pending } = useRefresh();
  const [pull, setPull] = useState(0);
  const [on, setOn] = useState(false);
  const ref = useRef(refresh);
  ref.current = refresh;

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    setOn(true);

    let startY = -1;
    let dist = 0;
    // Do not hijack a drag inside something that scrolls by itself (chat list, dialogs).
    const insideScroller = (el: EventTarget | null) => {
      for (let n = el as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
        if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) return true;
      }
      return false;
    };
    const onStart = (e: TouchEvent) => {
      startY = window.scrollY <= 0 && e.touches.length === 1 && !insideScroller(e.target) ? e.touches[0].clientY : -1;
      dist = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (startY < 0) return;
      if (window.scrollY > 0) {
        startY = -1;
        setPull(0);
        return;
      }
      dist = Math.max(0, e.touches[0].clientY - startY);
      setPull(Math.min(dist * 0.5, PULL_PX * 1.4));
    };
    const onEnd = () => {
      if (startY >= 0 && dist * 0.5 >= PULL_PX) ref.current(true);
      startY = -1;
      dist = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  if (!on || (!pull && !pending)) return null;
  const ready = pull >= PULL_PX;
  const y = pending ? PULL_PX * 0.6 : pull * 0.6;
  return (
    <Portal>
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 flex justify-center print:hidden"
        style={{ transform: `translateY(${y}px)`, opacity: pending ? 1 : Math.min(1, pull / PULL_PX) }}
      >
        <span className={`grid size-10 place-items-center rounded-full shadow-lg ${ready || pending ? "bg-teal text-white" : "bg-white text-teal"}`}>
          <span style={pending ? undefined : { transform: `rotate(${pull * 4}deg)` }} className="grid place-items-center">
            <RefreshIcon spinning={pending} size={18} />
          </span>
          <span className="sr-only">{pending ? "Memuat data terbaru" : ready ? "Lepas untuk memuat ulang" : "Tarik untuk memuat ulang"}</span>
        </span>
      </div>
    </Portal>
  );
}
