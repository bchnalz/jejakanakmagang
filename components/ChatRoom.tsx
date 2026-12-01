"use client";
import { Portal } from "./Portal";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { READ_KEY } from "./BottomNav";
import { PushToggle } from "./PushToggle";

type Msg = { id: string; user_id: string; tipe: string; isi: string; stiker_id: string; dikirim_pada: string; pending?: boolean };
type Person = { nama: string; peran: string; foto_url: string };
type Stiker = { id: string; nama: string };

const POLL_MS = 5000;

function jam(iso: string) {
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}
function tgl(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
}

export function ChatRoom({ myId }: { myId: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({});
  const [text, setText] = useState("");
  const [stiker, setStiker] = useState<Stiker[] | null>(null);
  const [panel, setPanel] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const last = useRef("");
  const bottom = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const markRead = (iso: string) => {
    try {
      if (iso > (localStorage.getItem(READ_KEY) ?? "")) localStorage.setItem(READ_KEY, iso);
    } catch {}
  };

  const poll = useCallback(async () => {
    const q = last.current ? `?after=${encodeURIComponent(last.current)}` : "";
    const r = await fetch(`/api/chat${q}`).catch(() => null);
    if (!r?.ok) return;
    const j: { messages: Msg[]; people: Record<string, Person> } = await r.json();
    setPeople(j.people);
    if (j.messages.length) {
      last.current = j.messages[j.messages.length - 1].dikirim_pada;
      markRead(last.current);
      setMsgs((cur) => {
        const ids = new Set(cur.filter((m) => !m.pending).map((m) => m.id));
        const fresh = j.messages.filter((m) => !ids.has(m.id));
        // Drop optimistic copies of messages that the server now returned.
        const kept = cur.filter((m) => !m.pending || !fresh.some((f) => f.user_id === m.user_id && f.isi === m.isi && f.stiker_id === m.stiker_id));
        return [...kept, ...fresh];
      });
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    poll();
    const t = setInterval(() => document.visibilityState === "visible" && poll(), POLL_MS);
    const onVis = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [poll]);

  useEffect(() => {
    const onScroll = () => {
      stick.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    if (stick.current) bottom.current?.scrollIntoView({ block: "end" });
  }, [msgs]);

  async function send(body: { tipe: "teks" | "stiker"; isi?: string; stiker_id?: string }) {
    const temp: Msg = { id: `tmp-${Date.now()}`, user_id: myId, tipe: body.tipe, isi: body.isi ?? "", stiker_id: body.stiker_id ?? "", dikirim_pada: new Date().toISOString(), pending: true };
    stick.current = true;
    setMsgs((m) => [...m, temp]);
    const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) {
      setMsgs((m) => m.filter((x) => x.id !== temp.id));
      alert("Pesan gagal terkirim. Cek koneksi internet.");
      return;
    }
    poll();
  }

  async function openPanel() {
    setPanel((p) => !p);
    if (!stiker) {
      const r = await fetch("/api/stiker");
      setStiker(r.ok ? (await r.json()).stiker : []);
    }
  }

  let lastDay = "";
  return (
    <div className="lg:mx-auto lg:max-w-3xl">
      <div className="mb-3 flex items-center justify-between lg:mb-6">
        <h1 className="text-2xl font-extrabold text-teal lg:text-3xl">Chat bersama</h1>
        <PushToggle compact />
      </div>

      {!loaded && <p className="py-10 text-center text-sm text-muted">Memuat pesan…</p>}
      {loaded && msgs.length === 0 && (
        <p className="card p-6 text-center text-sm text-muted">Belum ada pesan. Sapa teman-teman magang dan pembimbing! 👋</p>
      )}

      <ul className="space-y-1.5 pb-36 lg:pb-28">
        {msgs.map((m, i) => {
          const mine = m.user_id === myId;
          const p = people[m.user_id];
          const day = tgl(m.dikirim_pada);
          const showDay = day !== lastDay;
          lastDay = day;
          const prev = msgs[i - 1];
          const showName = !mine && (showDay || prev?.user_id !== m.user_id);
          return (
            <li key={m.id} className="animate-dissolve">
              {showDay && (
                <div className="my-4 text-center">
                  <span className="chip bg-teal-50 text-muted">{day}</span>
                </div>
              )}
              <div className={`flex ${mine ? "justify-end" : "justify-start"} ${showName ? "mt-3" : ""}`}>
                <div className={`max-w-[80%] lg:max-w-[65%] ${m.pending ? "opacity-60" : ""}`}>
                  {showName && (
                    <div className="mb-0.5 ml-1 text-xs font-bold text-teal">
                      {p?.nama ?? "?"}
                      {p && p.peran !== "magang" && <span className="ml-1 font-semibold text-salmon-700">· {p.peran}</span>}
                    </div>
                  )}
                  {m.tipe === "stiker" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/stiker/${m.stiker_id}`} alt="stiker" className="size-32 object-contain" />
                  ) : (
                    <div className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] ${mine ? "rounded-br-md bg-teal text-white" : "rounded-bl-md bg-white shadow-sm"}`}>
                      {m.isi}
                    </div>
                  )}
                  <div className={`mt-0.5 text-[10px] text-muted ${mine ? "text-right" : "ml-1"}`}>{m.pending ? "mengirim…" : jam(m.dikirim_pada)}</div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div ref={bottom} />

      <Portal>
      <div className="animate-dissolve fixed inset-x-0 bottom-[calc(61px+max(env(safe-area-inset-bottom),0.5rem))] z-20 mx-auto max-w-md px-3 pb-2 lg:bottom-0 lg:left-64 lg:max-w-[53rem] lg:px-10 lg:pb-6">
        {panel && (
          <div className="card animate-dissolve mb-2 max-h-64 overflow-y-auto p-3">
            {stiker === null && <p className="text-center text-sm text-muted">Memuat stiker…</p>}
            {stiker?.length === 0 && <p className="text-center text-sm text-muted">Belum ada stiker. Admin bisa menambahkannya di menu Admin.</p>}
            <div className="grid grid-cols-4 gap-2 lg:grid-cols-6">
              {stiker?.map((s) => (
                <button key={s.id} onClick={() => { setPanel(false); send({ tipe: "stiker", stiker_id: s.id }); }} className="aspect-square rounded-xl p-1 hover:bg-mint-50 active:scale-95">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/stiker/${s.id}`} alt={s.nama} className="size-full object-contain" loading="lazy" />
                </button>
              ))}
            </div>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const t = text.trim();
            if (!t) return;
            setText("");
            send({ tipe: "teks", isi: t });
          }}
          className="flex items-end gap-2 rounded-[28px] bg-white p-1.5 shadow-lg ring-1 ring-teal/10"
        >
          <button type="button" onClick={openPanel} className={`grid size-10 shrink-0 place-items-center rounded-full text-xl ${panel ? "bg-salmon text-ink" : "bg-mint"}`} aria-label="Stiker">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8" /><path d="M9 9.5h.01M15 9.5h.01" strokeWidth="3" /></svg>
          </button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !/Mobi/.test(navigator.userAgent)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            placeholder="Tulis pesan…"
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] outline-none"
          />
          <button className="grid size-10 shrink-0 place-items-center rounded-full bg-teal text-white disabled:opacity-40" disabled={!text.trim()} aria-label="Kirim">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z" /></svg>
          </button>
        </form>
      </div>
      </Portal>
    </div>
  );
}
