"use client";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (o: Record<string, unknown>) => void;
          renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function GoogleButton() {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  const onCredential = useCallback(
    async (res: { credential: string }) => {
      setBusy(true);
      setError("");
      const r = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: res.credential }),
      });
      if (r.ok) router.refresh();
      else {
        setError((await r.json().catch(() => ({}))).error ?? "Gagal masuk");
        setBusy(false);
      }
    },
    [router],
  );

  useEffect(() => {
    if (!ready || !ref.current || !window.google) return;
    window.google.accounts.id.initialize({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
      callback: onCredential,
      ux_mode: "popup",
    });
    window.google.accounts.id.renderButton(ref.current, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "continue_with",
      locale: "id",
      width: 280,
    });
  }, [ready, onCredential]);

  return (
    <div className="flex flex-col items-center gap-2">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={ref} className={busy ? "pointer-events-none opacity-50" : ""} style={{ minHeight: 44 }} />
      {busy && <p className="text-sm text-muted">Masuk…</p>}
      {error && <p className="text-sm font-medium text-salmon-600">{error}</p>}
    </div>
  );
}
