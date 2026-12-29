import styles from "./loading.module.css";

/** Shown the moment a tab is tapped, until its page arrives. */
export default function Loading() {
  return (
    <main className={`page ${styles.outline}`}>
      <p className="sr" role="status">Loading</p>
      <i /><i /><i /><i />
    </main>
  );
}
