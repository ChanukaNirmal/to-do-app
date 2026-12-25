import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE_DESCRIPTION =
  "DailyWin — සිංහල භාෂාවෙන් ඔබේ දවස සැලසුම් කරන්න. වැඩ, Daily Routines, Goals, ප්‍රගතිය සහ මතක් කිරීම් එකම ලස්සන තැනක.";

export const metadata: Metadata = {
  title: {
    default: "DailyWin — Daily Flow",
    template: "%s · DailyWin",
  },
  description: SITE_DESCRIPTION,
  applicationName: "DailyWin",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "DailyWin",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: "/icons/icon-192.png",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1e9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1210" },
  ],
};

const THEME_INIT = `(function(){try{var pref=null;try{var raw=localStorage.getItem("dailywin-app-v1");if(raw){var d=JSON.parse(raw);if(d&&d.settings&&(d.settings.theme==="light"||d.settings.theme==="dark"||d.settings.theme==="system"))pref=d.settings.theme;}}catch(e){}if(!pref){try{var t=localStorage.getItem("dailywin-theme");if(t==="light"||t==="dark"||t==="system")pref=t;}catch(e){}}pref=pref||"light";var dark=pref==="dark"||(pref==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=dark?"dark":"light";}catch(e){document.documentElement.dataset.theme="light";}})();`;

const PWA_INIT = `window.addEventListener("beforeinstallprompt",function(event){event.preventDefault();window.__deferredInstallPrompt=event;try{window.dispatchEvent(new Event("dailywin-install-ready"));}catch(e){}});window.addEventListener("appinstalled",function(){window.__deferredInstallPrompt=null;try{window.dispatchEvent(new Event("dailywin-installed"));}catch(e){}});if("serviceWorker" in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){});});}`;

const FONT_VARS = `:root{--font-sinhala:"Noto Sans Sinhala","Iskoola Pota","Nirmala UI","Segoe UI",sans-serif;--font-serif-sinhala:"Noto Serif Sinhala",Georgia,serif;--font-jakarta:"Plus Jakarta Sans","Segoe UI",ui-sans-serif,system-ui,sans-serif;}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="si" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@400..900&family=Noto+Serif+Sinhala:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400..800&display=swap"
        />
        <style dangerouslySetInnerHTML={{ __html: FONT_VARS }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        <script dangerouslySetInnerHTML={{ __html: PWA_INIT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
