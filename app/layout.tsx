import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./industrial.css";
import "./maritime-palette.css";
import { NetworkStatus } from "@/components/layout/NetworkStatus";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "700", "800", "900"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://phantom-tide.vercel.app"),
  title: { default: "Indian Ocean maritime review | Phantom Tide", template: "%s | Phantom Tide" },
  description: "Review Sentinel-1 acquisition footprints, marine weather context, and clearly labeled SAR training workflows for India's EEZ.",
  openGraph: {
    type: "website",
    title: "Indian Ocean maritime review | Phantom Tide",
    description: "Review satellite scene coverage and marine conditions across India's exclusive economic zone.",
    siteName: "Phantom Tide",
  },
  other: { "page-type": "software", "site-kind": "software" },
};

export const viewport: Viewport = { themeColor: "#03050a" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-type="software" className={`scroll-smooth ${inter.variable}`}>
      <body><NetworkStatus />{children}</body>
    </html>
  );
}
