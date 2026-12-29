import Link from "next/link";
import { notFound } from "next/navigation";
import { Disc } from "@/components/Disc";
import { OpenBook } from "@/components/Book";
import { EditPerson } from "@/components/EditPerson";
import { StoryRow } from "@/components/StoryRow";
import { secondParents } from "@/lib/relations";
import { getFamily, openStories } from "@/lib/family";
import styles from "./page.module.css";

export default async function PersonPage({ params }: { params: Promise<{ familyId: string; personId: string }> }) {
  const { familyId, personId } = await params;
  const family = await getFamily(familyId);
  const person = family.people.find((p) => p.id === personId);
  if (!person) notFound();
  const stories = await openStories(family, family.stories.filter((s) => s.speakerId === person.id));

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <Link href={`/f/${family.id}/tree`} className={styles.back}>← The family</Link>
        <header className={styles.header}>
          <div className={styles.card}><div className={styles.sleeve} style={{ background: `color-mix(in oklab, ${person.label[0]} 42%, #dccba6)` }}><Disc person={person} /></div></div>
          <div>
            <h1>{person.familyName}</h1>
            <p>{person.name}</p>
            {person.birthYear && <p className="muted">{person.deathYear ? `${person.birthYear} to ${person.deathYear}` : `Born ${person.birthYear}`}</p>}
          </div>
        </header>
        <OpenBook family={family} person={person} />
        {family.joined && <EditPerson familyId={family.id} person={person} joined={family.joined.includes(person.id)} parents={secondParents(family.relationships, person.id).map((id) => family.people.find((p) => p.id === id)!)} />}
        {stories.length ? (
          <ul className={styles.stories}>{stories.map((s) => <StoryRow key={s.id} family={family} story={s} onPersonPage />)}</ul>
        ) : (
          <div className={styles.none}>
            <p>No stories from {person.familyName} yet.</p>
            {!person.deathYear && <Link className="btn" href={`/f/${family.id}/record?who=${person.id}`}>Record with {person.familyName}</Link>}
          </div>
        )}
      </div>
    </main>
  );
}
