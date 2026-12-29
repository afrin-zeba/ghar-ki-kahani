"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import styles from "./Dock.module.css";

const places = [["", "Stories"], ["/tree", "Family"], ["/record", "Record"], ["/chat", "Chat"]] as const;

/** Lights the tapped tab even when its page is not here yet. */
function Tapped() {
  return <i hidden data-tapped={useLinkStatus().pending || undefined} />;
}

export function Dock({ familyId, asking }: { familyId: string; asking?: number }) {
  const path = usePathname();
  const router = useRouter();
  const base = `/f/${familyId}`;
  // Once, when the app opens. prefetch on the links would load every tab again after each refresh, and chat refreshes often.
  useEffect(() => {
    for (const [to] of places) if (base + to !== location.pathname) router.prefetch(base + to, { kind: "full" });
  }, [base, router]);
  const here = (to: string) => (to ? path.startsWith(base + to) || (to === "/tree" && ["/person", "/book"].some((p) => path.startsWith(base + p))) : path === base || ["/q/", "/timeline", "/search"].some((p) => path.startsWith(base + p)));
  return (
    <nav className={styles.dock} aria-label="Main">
      <Link href="/" className={styles.home} aria-label="Home">
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7M6.5 9.5V20h11V9.5" /></svg>
        <span>Home</span>
      </Link>
      {places.map(([to, label]) => (
        <Link key={to} href={base + to} aria-current={here(to) ? "page" : undefined}>
          {label}<Tapped />
          {to === "/tree" && !!asking && <b className={styles.dot}><span className="sr">, someone wants to join</span></b>}
        </Link>
      ))}
    </nav>
  );
}
