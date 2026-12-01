import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SwRegister } from "@/components/SwRegister";
import { Splash } from "@/components/Splash";
import { InstallPrompt } from "@/components/InstallPrompt";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "JAM · Jejak Anak Magang", template: "%s · JAM" },
  description: "Catat jejakmu tiap hari, cetak tiap minggu.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "JAM", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0f4953",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Runs before first paint: skip the splash if this session already saw it, or
// on the print page and the public library page.
// Also keeps the browser's install offer, which can fire before React hydrates.
const SPLASH_GATE = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__jamBip=e;dispatchEvent(new Event("jam:bip"))});try{if(sessionStorage.getItem("jam_splash")||location.pathname.indexOf("/cetak")===0||location.pathname.indexOf("/pustaka")===0)document.documentElement.dataset.splash="off"}catch(e){document.documentElement.dataset.splash="off"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SPLASH_GATE }} />
        <link rel="preload" href="/brand/logo-full.webp" as="image" type="image/webp" />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <Splash />
        {children}
        <SwRegister />
        <InstallPrompt />
      </body>
    </html>
  );
}
