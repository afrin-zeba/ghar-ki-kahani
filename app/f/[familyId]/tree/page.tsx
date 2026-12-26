import Link from "next/link";
import { notFound } from "next/navigation";
import { Tree } from "@/components/Tree";
import { families } from "@/lib/fixtures";
import styles from "./page.module.css";

export default async function TreePage({ params }: { params: Promise<{ familyId: string }> }) {
  const family = families[(await params).familyId];
  if (!family) notFound();

  return (
    <main className={styles.wall}>
      {family.people.length > 0 ? (
        <>
          <header className={styles.header}>
            <div>
              <h1>The {family.name} family</h1>
              <p className="muted">Tap anyone to hear their stories.</p>
            </div>
            <Link className="btn quiet" href="/start?step=invite">Invite family</Link>
          </header>
          <Tree family={family} />
        </>
      ) : (
        <div className={styles.empty}>
          <h1>Your family tree starts here</h1>
          <p>Add yourself, then your parents and grandparents. Their stories will hang here.</p>
          <Link className="btn" href="/start?step=people">Add the first person</Link>
        </div>
      )}
    </main>
  );
}
