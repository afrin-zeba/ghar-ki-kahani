import Link from "next/link";
import { myFamily } from "@/lib/family";
import { TryOut } from "@/components/TryOut";
import { getUser, signInWorks } from "@/lib/supabase";
import styles from "./page.module.css";

export default async function Welcome() {
  const user = await getUser();
  const mine = user && (await myFamily().catch(() => undefined)); // this page opens even when the database does not
  return (
    <main className={styles.page}>
      <div className={styles.scenes} aria-hidden="true">
        {["radio", "scooter", "mango", "wedding"].map((s) => <img key={s} src={`/prints/${s}.jpg`} alt="" width={1200} height={860} />)}
      </div>
      <div className={styles.words}>
        <h1>Ghar Ki Kahani</h1>
        <p>One question a week. Your family&rsquo;s stories, kept in their own voices.</p>
        <div className={styles.ways}>
          <Link className="btn" href={mine ? `/f/${mine}` : "/start"}>{mine ? "Open your family" : "Start your family"}</Link>
          <Link className="btn quiet" href="/join">I have an invite</Link>
        </div>
        {!mine && signInWorks && <TryOut />}
        <Link className={styles.look} href="/f/saxena" prefetch>Look around a sample family</Link>
      </div>
    </main>
  );
}
