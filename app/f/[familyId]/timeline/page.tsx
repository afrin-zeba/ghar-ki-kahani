import Link from "next/link";
import { Views } from "@/components/Views";
import { getFamily, openMoments } from "@/lib/family";
import type { Moment } from "@/lib/types";
import styles from "./page.module.css";

export default async function TimelinePage({ params }: { params: Promise<{ familyId: string }> }) {
  const family = await getFamily((await params).familyId);
  const years = new Map<string, Moment[]>();
  for (const m of await openMoments(family)) {
    const year = m.when ?? "No date";
    years.set(year, [...(years.get(year) ?? []), m]);
  }

  return (
    <main className="page">
      <header className={styles.head}>
        <h1>Timeline</h1>
        <Views familyId={family.id} at="timeline" />
      </header>
      {years.size ? (
        <ol className={styles.years}>
          {[...years].map(([year, moments]) => (
            <li key={year}>
              <h2>{year}</h2>
              {year === "No date" && <p className="muted">Know the year? Open the story, tap Correct, and add it to the moment.</p>}
              <ul>
                {moments.map((m, i) => (
                  <li key={i}>
                    <Link href={`/f/${family.id}/q/${m.questionId}?play=${m.storyId}&p=${m.segment}&auto=1`}>
                      <strong>{m.title}</strong>
                      <span>{[m.dateText !== m.when && m.dateText, m.place].filter(Boolean).join(" · ")}</span>
                      <span className={styles.who}><i aria-hidden="true">▶</i> Hear {family.people.find((p) => p.id === m.tellerId)!.familyName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles.none}>
          <p>Moments appear here as stories are told: a first job, a wedding, the day someone left home.</p>
          <Link className="btn" href={`/f/${family.id}/record`}>Record a story</Link>
        </div>
      )}
    </main>
  );
}
