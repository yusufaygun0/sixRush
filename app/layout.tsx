import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SixRush | Roll 100 Dice",
  description:
    "Roll 100 dice, chase the sixes, and climb the global SixRush leaderboard.",
  openGraph: {
    title: "SixRush",
    description:
      "Roll 100 dice. Chase the sixes. Climb the global leaderboard.",
    type: "website"
  }
};

export const viewport: Viewport = {
  themeColor: "#05060d",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
