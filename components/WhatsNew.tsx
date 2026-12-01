"use client";
import { useEffect, useRef, useState } from "react";
import { CHANGELOG, SEEN_KEY, unseen, type Rilis } from "@/lib/changelog";
import { Portal } from "./Portal";

const LEAVE_MS = 320;

// "Apa yang baru": after an update, shows the changelog entries this person
// has not seen yet, once. Edit lib/changelog.ts to add a release note.
export function WhatsNew() {
  const [items, setItems] = useState<Rilis[]>([]);
  const [leaving, setLeaving] = useState(false);
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!CHANGELOG.length) return;
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(SEEN_KEY);
    } catch {
      return;
    }
    if (!seen) {
      // No record yet: someone who used JAM before (a service worker already
      // controls the page, or the app left data behind) gets the latest note;
      // a brand-new install just starts at the current version.
      let returning = !!navigator.serviceWorker?.controller;
      try {
        returning ||= Object.keys(localStorage).some((k) => k.startsWith("jam_"));
      } catch {}
      if (!returning) {
        try {
          localStorage.setItem(SEEN_KEY, CHANGELOG[0].id);
        } catch {}
        return;
      }
    }
    const list = unseen(seen);
    if (!list.length) return;
    // Let the splash screen go first.
    const delay = document.documentElement.dataset.splash === "off" ? 400 : 2200;
    const t = setTimeout(() => setItems(list), delay);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!items.length) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  function close() {
    try {
      localStorage.setItem(SEEN_KEY, CHANGELOG[0].id);
    } catch {}
    setLeaving(true);
    setTimeout(() => setItems([]), LEAVE_MS);
  }

  if (!items.length) return null;
  return (
    <Portal>
      <div className={`whatsnew fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center print:hidden ${leaving ? "is-leaving" : ""}`}>
        <div className="whatsnew-backdrop absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={close} aria-hidden="true" />
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="whatsnew-title"
          className="whatsnew-card card relative max-h-[85dvh] w-full max-w-md overflow-y-auto p-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:pb-6"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-salmon-700">Apa yang baru</p>
          <h2 id="whatsnew-title" className="mt-1 text-xl font-extrabold text-teal">
            {items[0].judul}
          </h2>
          {items.map((r, i) => (
            <div key={r.id} className={i ? "mt-5 border-t border-teal/10 pt-4" : "mt-3"}>
              {i > 0 && <h3 className="font-bold text-teal">{r.judul}</h3>}
              <p className="text-xs text-muted">{r.tanggal}</p>
              <ul className="mt-3 space-y-2.5">
                {r.poin.map((p) => (
                  <li key={p} className="flex gap-3 text-[15px] leading-snug text-ink">
                    <span aria-hidden="true" className="mt-[7px] size-2 shrink-0 rounded-full bg-salmon" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <button ref={okRef} type="button" onClick={close} className="btn-primary mt-6 w-full">
            Oke, mengerti
          </button>
        </section>
      </div>
    </Portal>
  );
}
