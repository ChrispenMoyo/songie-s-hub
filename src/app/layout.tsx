import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { DEFAULT_STORE_SETTINGS } from "@/lib/settings/schemas";
import "./globals.css";

const manrope = localFont({
  src: "../fonts/manrope-latin.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-manrope",
  fallback: ["system-ui", "arial"],
});

export const metadata: Metadata = {
  title: {
    default: DEFAULT_STORE_SETTINGS.seo.defaultTitle,
    template: `%s · ${DEFAULT_STORE_SETTINGS.storeName}`,
  },
  description: DEFAULT_STORE_SETTINGS.seo.defaultDescription,
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  themeColor: "#142b4a",
  width: "device-width",
  initialScale: 1,
  // Let env(safe-area-inset-*) resolve on notched/gesture-navigation devices.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}
