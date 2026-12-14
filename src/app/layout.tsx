import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./auth-premium.css";

export const metadata: Metadata = {
  title: {
    default: "ANAIRA HOMES | Find a place that feels like home",
    template: "%s | ANAIRA HOMES",
  },
  description:
    "Discover rooms, flats, houses and shared stays across Kullu–Manali. Explore verified property information and connect with owners.",
  applicationName: "ANAIRA HOMES",
  metadataBase: new URL("https://anaira-homes-manali.vercel.app"),
};

export const viewport: Viewport = {
  themeColor: "#10251f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
