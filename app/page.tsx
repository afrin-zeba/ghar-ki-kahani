import Link from "next/link";
import styles from "./page.module.css";

export default function Welcome() {
  return (
    <main className={styles.page}>
      <div className={styles.scenes} aria-hidden="true">
        {["radio", "scooter", "mango", "wedding"].map((s) => <img key={s} src={`/prints/${s}.jpg`} alt="" width={1200} height={860} />)}
      </div>
      <div className={styles.words}>
        <h1>Ghar Ki Kahani</h1>
        <p>One question a week. Your family&rsquo;s stories, kept in their own voices.</p>
        <div className={styles.ways}>
          <Link className="btn" href="/start">Start your family</Link>
          <Link className="btn quiet" href="/join/sample">I have an invite</Link>
        </div>
        <Link className={styles.look} href="/f/saxena">Look around a sample family</Link>
      </div>
    </main>
  );
}
