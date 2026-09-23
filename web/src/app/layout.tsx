import type { Metadata, Viewport } from "next";
import { Hud } from "@/components/Hud";
import { CommandBar } from "@/components/CommandBar";
import { Toaster } from "@/components/Toaster";
import { Shortcuts } from "@/components/Shortcuts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { siteName: "Meridian", type: "website" },
  twitter: { card: "summary_large_image" },
  title: { default: "Meridian — find where life fits", template: "%s · Meridian" },
  description:
    "Meridian charts the true cost of living in 160 cities: rent, groceries, transit, live weather and the local news mood, distilled into one index.",
};

export const viewport: Viewport = { themeColor: "#050507" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&family=Space+Mono:wght@400;700&display=swap"
        />
      </head>
      <body className="min-h-screen">
        <a href="#main" className="hud sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50">
          Skip to content
        </a>
        <Hud />
        <div id="main">{children}</div>
        <CommandBar />
        <Toaster />
        <Shortcuts />
      </body>
    </html>
  );
}
