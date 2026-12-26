import type { Metadata, Viewport } from "next";
import { Allura, Mukta, Tiro_Devanagari_Hindi } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const allura = Allura({ weight: "400", subsets: ["latin"], variable: "--font-allura" });
const tiro = Tiro_Devanagari_Hindi({ weight: "400", style: ["normal", "italic"], subsets: ["latin", "devanagari"], variable: "--font-tiro" });
const mukta = Mukta({ weight: ["400", "600"], subsets: ["latin", "devanagari"], variable: "--font-mukta" });

export const metadata: Metadata = {
  title: "Ghar Ki Kahani",
  description: "Your family's stories, in their own voices.",
};
export const viewport: Viewport = { themeColor: "#1a100c" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${allura.variable} ${tiro.variable} ${mukta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
