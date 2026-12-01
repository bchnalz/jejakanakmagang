"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";

type Item = { href: string; label: string; icon: React.ReactNode };

const I = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  chat: <path d="M4 5h16v11H8l-4 4z" />,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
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
export function BottomNav({ peran, myId, nama = "", fotoUrl = "" }: { peran: string; myId: string; nama?: string; fotoUrl?: string }) {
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
    { href: "/chat", label: "Chat", icon: I.chat },
    ...(peran === "admin" ? [{ href: "/admin", label: "Admin", icon: I.shield }] : []),
    { href: "/profil", label: "Profil", icon: I.user },
  ];

  const isActive = (href: string) => path === href || path.startsWith(href + "/");
  const badge = unread > 99 ? "99+" : String(unread);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-teal/10 bg-white px-4 py-6 lg:flex print:hidden">
        <Link href="/" className="px-2"><Logo /></Link>
        {peran !== "pembimbing" && (
          <Link href="/kegiatan/baru" className="btn-accent mt-8 w-full shadow-lg shadow-salmon/30">
            <span className="text-lg leading-none">+</span> Kegiatan baru
          </Link>
        )}
        <ul className={`${peran !== "pembimbing" ? "mt-6" : "mt-10"} space-y-1`}>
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
                  {it.href === "/chat" && unread > 0 && (
                    <span className="min-w-6 rounded-full bg-salmon px-1.5 text-center text-[11px] leading-6 text-white">{badge}</span>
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

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-teal/10 bg-white/95 backdrop-blur lg:hidden print:hidden">
        <ul className="mx-auto flex max-w-md">
          {items.map((it) => {
            const active = isActive(it.href);
            return (
              <li key={it.href} className="flex-1">
                <Link href={it.href} className={`relative flex flex-col items-center gap-1 pb-1 pt-2.5 text-[11px] font-semibold ${active ? "text-teal" : "text-muted"}`}>
                  <span className={`grid h-8 w-14 place-items-center rounded-full transition ${active ? "bg-mint" : ""}`}>
                    <Icon d={it.icon} />
                  </span>
                  {it.label}
                  {it.href === "/chat" && unread > 0 && (
                    <span className="absolute left-1/2 top-1.5 ml-2 min-w-5 rounded-full bg-salmon px-1.5 text-center text-[10px] leading-5 text-white">{badge}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
