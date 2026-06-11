import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KRM Tipp-Arena 26",
  description: "Das WM-2026-Tippspiel der KRM Kunststoff-Recycling-Maschinen GmbH",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "KRM Tipp-Arena", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#2a743c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
