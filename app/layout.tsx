import type { Metadata, Viewport } from "next";
import { Allura, Mukta, Tiro_Devanagari_Hindi } from "next/font/google";
import type { ReactNode } from "react";
import { SignOut } from "@/components/SignOut";
import Link from "next/link";
import styles from "@/components/TryOut.module.css";
import { getUser, isGuest } from "@/lib/supabase";
import "./globals.css";

const allura = Allura({ weight: "400", subsets: ["latin"], variable: "--font-allura" });
const tiro = Tiro_Devanagari_Hindi({ weight: "400", style: ["normal", "italic"], subsets: ["latin", "devanagari"], variable: "--font-tiro" });
const mukta = Mukta({ weight: ["400", "600"], subsets: ["latin", "devanagari"], variable: "--font-mukta" });

export const metadata: Metadata = {
  title: "Ghar Ki Kahani",
  description: "Your family's stories, in their own voices.",
};
export const viewport: Viewport = { themeColor: "#1a100c" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const guest = await isGuest();
  return (
    <html lang="en" data-guest={guest || undefined} className={`${allura.variable} ${tiro.variable} ${mukta.variable}`}>
      <body>
        {guest && <div className={styles.bar}><span className={styles.long}>You are trying a little of everything. It is all deleted after a day.</span><span className={styles.short}>Deleted after a day</span><Link href="/start">Sign in to do more</Link></div>}
        {(await getUser()) && <SignOut guest={guest} />}
        {children}
      </body>
    </html>
  );
}
