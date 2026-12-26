"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./Overlay.module.css";

/** Full-screen room over the page. A native dialog gives focus trapping and Escape. */
export function Overlay({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, []);
  return (
    <dialog ref={ref} className={styles.room} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {children}
      <button type="button" className={styles.close} onClick={onClose}>Close</button>
    </dialog>
  );
}
