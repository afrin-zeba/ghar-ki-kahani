"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Dock.module.css";

const places = [["", "Stories"], ["/tree", "Family"], ["/record", "Record"], ["/chat", "Chat"]] as const;

export function Dock({ familyId }: { familyId: string }) {
  const path = usePathname();
  const base = `/f/${familyId}`;
  const here = (to: string) => (to ? path.startsWith(base + to) || (to === "/tree" && ["/person", "/book"].some((p) => path.startsWith(base + p))) : path === base || ["/q/", "/timeline", "/search"].some((p) => path.startsWith(base + p)));
  return (
    <nav className={styles.dock} aria-label="Main">
      <Link href="/" className={styles.home} aria-label="Home">
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7M6.5 9.5V20h11V9.5" /></svg>
        <span>Home</span>
      </Link>
      {places.map(([to, label]) => <Link key={to} href={base + to} aria-current={here(to) ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
