"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Dock.module.css";

const places = [["", "Stories"], ["/tree", "Family"], ["/record", "Record"], ["/chat", "Chat"]] as const;

export function Dock({ familyId }: { familyId: string }) {
  const path = usePathname();
  const base = `/f/${familyId}`;
  const here = (to: string) => (to ? path.startsWith(base + to) || (to === "/tree" && path.startsWith(`${base}/person`)) : path === base || path.startsWith(`${base}/q/`));
  return (
    <nav className={styles.dock} aria-label="Main">
      {places.map(([to, label]) => <Link key={to} href={base + to} aria-current={here(to) ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
