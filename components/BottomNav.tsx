"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Item = { href: string; label: string; icon: React.ReactNode };

const I = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  chat: <path d="M4 5h16v11H8l-4 4z" />,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>,
};

export const READ_KEY = "jam_chat_read";

export function BottomNav({ peran, myId }: { peran: string; myId: string }) {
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

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-teal/10 bg-white/95 backdrop-blur print:hidden">
      <ul className="mx-auto flex max-w-md">
        {items.map((it) => {
          const active = path === it.href || path.startsWith(it.href + "/");
          return (
            <li key={it.href} className="flex-1">
              <Link href={it.href} className={`relative flex flex-col items-center gap-1 pb-1 pt-2.5 text-[11px] font-semibold ${active ? "text-teal" : "text-muted"}`}>
                <span className={`grid h-8 w-14 place-items-center rounded-full transition ${active ? "bg-mint" : ""}`}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{it.icon}</svg>
                </span>
                {it.label}
                {it.href === "/chat" && unread > 0 && (
                  <span className="absolute left-1/2 top-1.5 ml-2 min-w-5 rounded-full bg-salmon px-1.5 text-center text-[10px] leading-5 text-white">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
