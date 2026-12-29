import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { Asking } from "@/components/Asking";
import { Manage } from "@/components/Manage";
import { Tree } from "@/components/Tree";
import { getFamily } from "@/lib/family";
import styles from "./page.module.css";

async function leave() {
  "use server";
  await signOut();
  redirect("/");
}

export default async function TreePage({ params }: { params: Promise<{ familyId: string }> }) {
  const family = await getFamily((await params).familyId);

  return (
    <main className={styles.wall}>
      {family.people.length > 0 ? (
        <>
          {!!family.asking?.length && <Asking family={family} />}
          <header className={styles.header}>
            <div>
              <h1>The {family.name} family</h1>
              <p className="muted">Tap anyone to hear their stories.</p>
            </div>
            <div className={styles.ways}>
              {family.joined && <form action={leave}><button className={styles.out}>Sign out</button></form>}
              {family.joined && <Link className="btn quiet" href={`/start?f=${family.id}`}>Add a person</Link>}
              <Link className="btn quiet" href={`/start?f=${family.id}&step=invite`}>Invite family</Link>
            </div>
          </header>
          <Tree family={family} />
          {family.joined && <Manage family={family} />}
        </>
      ) : (
        <div className={styles.empty}>
          <h1>Your family tree starts here</h1>
          <p>Add yourself, then your parents and grandparents. Their stories will hang here.</p>
          <Link className="btn" href="/start">Add the first person</Link>
        </div>
      )}
    </main>
  );
}
