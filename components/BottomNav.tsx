"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";

type Item = { href: string; label: string; short?: string; icon: React.ReactNode };

const I = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  chat: <path d="M4 5h16v11H8l-4 4z" />,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M19 19v2H6" /></>,
  clock: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>,
};

function Icon({ d, size = 22 }: { d: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{d}</svg>
  );
}

const PERAN: Record<string, string> = { magang: "Anak magang", pembimbing: "Pembimbing", admin: "Admin" };

export const READ_KEY = "jam_chat_read";

// Mobile: bottom tab bar. Desktop (lg+): fixed sidebar. One component so the
// unread-chat poller runs once.
export function BottomNav({ peran, myId, nama = "", fotoUrl = "", menunggu = 0, tinjau = 0, absensi = false }: { peran: string; absensi?: boolean; myId: string; nama?: string; fotoUrl?: string; menunggu?: number; tinjau?: number }) {
  const path = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (path.startsWith("/chat")) {
      setUnread(0);
      return;
    }
    let stop = false;
    async function check() {
      let since = "";
      try {
        since = localStorage.getItem(READ_KEY) ?? "";
      } catch {}
      if (!since) since = new Date(Date.now() - 864e5).toISOString();
      const r = await fetch(`/api/chat?after=${encodeURIComponent(since)}`).catch(() => null);
      if (!r?.ok || stop) return;
      const { messages } = await r.json();
      setUnread(messages.filter((m: { user_id: string }) => m.user_id !== myId).length);
    }
    check();
    const t = setInterval(check, 30000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [path, myId]);

  const items: Item[] = [
    peran === "magang"
      ? { href: "/beranda", label: "Beranda", icon: I.home }
      : { href: "/pantau", label: "Pantau", icon: I.eye },
    ...(peran === "magang" && absensi ? [{ href: "/absensi", label: "Absensi", icon: I.clock }] : []),
    { href: "/perpustakaan", label: "Perpustakaan", short: "Pustaka", icon: I.book },
    { href: "/chat", label: "Chat", icon: I.chat },
    ...(peran === "admin" ? [{ href: "/admin", label: "Admin", icon: I.shield }] : []),
    { href: "/profil", label: "Profil", icon: I.user },
  ];

  const isActive = (href: string) => path === href || path.startsWith(href + "/");
  // Badge per tab: unread chat messages, and (admin) accounts waiting for approval.
  const counts: Record<string, number> = { "/chat": unread, "/admin": menunggu, "/perpustakaan": tinjau };
  const badgeText = (n: number) => (n > 99 ? "99+" : String(n));
  const badgeLabel: Record<string, string> = { "/chat": "pesan belum dibaca", "/admin": "pendaftar menunggu", "/perpustakaan": "karya menunggu ditinjau" };

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-teal/10 bg-white px-4 py-6 lg:flex print:hidden">
        <Link href="/" className="px-2"><Logo /></Link>
        {peran === "magang" && (
          <Link href="/kegiatan/baru" className="btn-accent mt-8 w-full shadow-lg shadow-salmon/30">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg> Kegiatan baru
          </Link>
        )}
        <ul className={`${peran === "magang" ? "mt-6" : "mt-10"} space-y-1`}>
          {items.map((it) => {
            const active = isActive(it.href);
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-mint text-teal" : "text-muted hover:bg-teal-50 hover:text-teal"}`}
                >
                  <Icon d={it.icon} size={20} />
                  <span className="flex-1">{it.label}</span>
                  {(counts[it.href] ?? 0) > 0 && (
                    <span className="min-w-6 rounded-full bg-salmon px-1.5 text-center text-[11px] font-bold leading-6 text-ink">
                      {badgeText(counts[it.href])}
                      <span className="sr-only"> {badgeLabel[it.href]}</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/profil" className="mt-auto flex items-center gap-3 rounded-2xl bg-cream p-3 transition hover:bg-teal-50">
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoUrl} alt="" className="size-10 rounded-full ring-2 ring-mint" referrerPolicy="no-referrer" />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint font-bold text-teal">{nama[0] ?? "?"}</span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-ink">{nama}</span>
            <span className="block text-xs text-muted">{PERAN[peran] ?? peran}</span>
          </span>
        </Link>
      </aside>

      {/* Mobile tab bar: icon-only tabs, the active one expands into a pill
          that reveals its label (label width animates via grid 0fr -> 1fr). */}
      <nav aria-label="Navigasi utama" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-teal/10 bg-white/95 backdrop-blur lg:hidden print:hidden">
        <ul className="mx-auto flex max-w-md items-center justify-around px-3 pt-2">
          {items.map((it) => {
            const active = isActive(it.href);
            const count = counts[it.href] ?? 0;
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  aria-current={active ? "page" : undefined}
                  className={`tab-pill group flex h-11 items-center rounded-full px-3.5 ${active ? "bg-mint text-teal" : "text-muted hover:text-teal"}`}
                >
                  <span className="relative grid place-items-center transition-transform duration-150 group-active:scale-90">
                    <Icon d={it.icon} />
                    {count > 0 && (
                      <span className="absolute -right-2 -top-1.5 min-w-[18px] rounded-full bg-salmon px-1 text-center text-[10px] font-bold leading-[18px] text-ink ring-2 ring-white">
                        {badgeText(count)}
                        <span className="sr-only"> {badgeLabel[it.href]}</span>
                      </span>
                    )}
                  </span>
                  <span className="tab-label grid" data-open={active || undefined}>
                    <span className="min-w-0 overflow-hidden whitespace-nowrap">
                      <span className="block pl-2 text-sm font-bold">{it.short ?? it.label}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
