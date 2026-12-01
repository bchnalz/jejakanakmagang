"use client";
import { useEffect, useState } from "react";

const KEY = "jam_splash";
const MIN_MS = 900;
const MAX_MS = 2600;
const LEAVE_MS = 480;

// Opening screen, shown once per app session. A tiny inline script in the root
// layout hides it before first paint for sessions that already saw it, so it
// never flashes on reloads or in-app navigation.
export function Splash() {
  const [phase, setPhase] = useState<"show" | "leaving" | "done">("show");

  useEffect(() => {
    if (document.documentElement.dataset.splash === "off") {
      setPhase("done");
      return;
    }
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    const start = performance.now();
    let leaveTimer: ReturnType<typeof setTimeout> | undefined;
    let doneTimer: ReturnType<typeof setTimeout> | undefined;
    const leave = () => {
      if (leaveTimer) return;
      const wait = Math.max(0, MIN_MS - (performance.now() - start));
      leaveTimer = setTimeout(() => {
        setPhase("leaving");
        doneTimer = setTimeout(() => setPhase("done"), LEAVE_MS);
      }, wait);
    };
    if (document.readyState === "complete") leave();
    else window.addEventListener("load", leave, { once: true });
    const cap = setTimeout(leave, MAX_MS);
    return () => {
      window.removeEventListener("load", leave);
      clearTimeout(cap);
      clearTimeout(leaveTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;
  return (
    <div className={`splash print:hidden ${phase === "leaving" ? "is-leaving" : ""}`} role="status" aria-label="Memuat JAM">
      <div className="flex flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-full.webp" alt="" width={288} height={288} className="size-72 max-w-[78vw] object-contain" fetchPriority="high" />
        <div className="splash-steps mt-2 flex gap-2" aria-hidden="true">
          <span className="size-2 rounded-full bg-salmon" />
          <span className="size-2 rounded-full bg-salmon" />
          <span className="size-2 rounded-full bg-salmon" />
        </div>
      </div>
    </div>
  );
}
