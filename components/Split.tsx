import type { ReactNode } from "react";
import styles from "./Split.module.css";

/** A matchbox label on one side, one small task on the other. */
export function Split({ print, children }: { print: string; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.scene} aria-hidden="true"><img key={print} src={`/prints/${print}.jpg`} alt="" width={1200} height={860} /></div>
      <div className={styles.side}>{children}</div>
    </main>
  );
}
