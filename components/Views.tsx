import Link from "next/link";
import styles from "./Views.module.css";

/** The ways to look at a family's stories, on top of each of them. */
export function Views({ familyId, at, onPick }: { familyId: string; at: "line" | "list" | "timeline"; onPick?: (list: boolean) => void }) {
  const base = `/f/${familyId}`;
  return (
    <div className={styles.views}>
      <div className={styles.toggle} role="group" aria-label="View">
        {onPick ? (
          <>
            <button type="button" aria-pressed={at === "line"} onClick={() => onPick(false)}>Line</button>
            <button type="button" aria-pressed={at === "list"} onClick={() => onPick(true)}>List</button>
            <Link href={`${base}/timeline`}>Timeline</Link>
          </>
        ) : (
          <>
            <Link href={base}>Line</Link>
            <Link href={`${base}?view=list`}>List</Link>
            <Link href={`${base}/timeline`} aria-current="page">Timeline</Link>
          </>
        )}
      </div>
      <Link href={`${base}/search`} className={styles.search} aria-label="Search the stories">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      </Link>
    </div>
  );
}
