"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Item = { jenis: string; label: string; info: string; nyala: boolean };

/** Which kinds of notifications reach this person (on top of the device switch above). */
export function NotifPilihan({ items }: { items: Item[] }) {
  const router = useRouter();
  const [state, setState] = useState(() => Object.fromEntries(items.map((i) => [i.jenis, i.nyala])));
  const [busy, setBusy] = useState("");
  if (!items.length) return null;
  return (
    <ul className="mt-4 space-y-2 border-t border-teal/10 pt-4">
      {items.map((i) => (
        <li key={i.jenis}>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 accent-teal"
              checked={state[i.jenis]}
              disabled={busy === i.jenis}
              onChange={async (e) => {
                const nyala = e.target.checked;
                setBusy(i.jenis);
                setState((s) => ({ ...s, [i.jenis]: nyala }));
                const r = await fetch("/api/profil/notif", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ jenis: i.jenis, nyala }),
                }).catch(() => null);
                if (!r?.ok) setState((s) => ({ ...s, [i.jenis]: !nyala }));
                setBusy("");
                router.refresh();
              }}
            />
            <span>
              <span className="font-semibold text-teal">{i.label}</span>
              <span className="block text-xs text-muted">{i.info}</span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
