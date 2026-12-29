import Link from "next/link";
import { notFound } from "next/navigation";
import { LeaveOut, OpenBook, PrintBook } from "@/components/Book";
import styles from "@/components/Book.module.css";
import { read } from "@/lib/chapters";
import { getFamily, openBook } from "@/lib/family";

export default async function BookPage({ params }: { params: Promise<{ familyId: string; personId: string }> }) {
  const { familyId, personId } = await params;
  const family = await getFamily(familyId);
  const person = family.people.find((p) => p.id === personId);
  if (!person) notFound();
  const all = await openBook(family, person);
  const back = <Link href={`/f/${family.id}/person/${person.id}`} className="muted">← {person.familyName}</Link>;
  if (all.length < 3) return <main className="page">{back}<h1 style={{ margin: "14px 0" }}>{person.familyName}’s stories</h1><OpenBook family={family} person={person} /></main>;

  const chapters = all.filter((c) => !c.leftOut), out = all.filter((c) => c.leftOut);
  const years = [...new Set(chapters.map((c) => c.story.at?.slice(0, 4)).filter(Boolean))].sort();
  const seconds = chapters.reduce((sum, c) => sum + c.story.durationSeconds, 0);
  const writing = chapters.filter((c) => c.state === "writing").length, waiting = chapters.filter((c) => c.state === "waiting").length;

  return (
    <main className={styles.page}>
      <div className={styles.bar}>
        {back}
        {family.trial ? <p className="muted">To print it or save it as a PDF, sign in with your email.</p> : <PrintBook />}
        <p className="muted">These are private family stories. Share the book with care.</p>
        {writing > 0 && <p role="status">Writing {writing === 1 ? "1 more chapter" : `${writing} more chapters`}. Until then you see their translated words.</p>}
        {waiting > 0 && <p role="status">{waiting === 1 ? "1 chapter" : `${waiting} chapters`} will be written tomorrow, because today’s limit is reached.</p>}
      </div>

      <article className={styles.book}>
        <header className={styles.cover}>
          <h1>{person.familyName}’s stories</h1>
          <p>{person.name}</p>
          <p>The {family.name} family</p>
          {years.length > 0 && <p>Told in {years.length > 1 ? `${years[0]} to ${years.at(-1)}` : years[0]}</p>}
        </header>

        <nav className={styles.contents} aria-label="Chapters">
          <h2>Contents</h2>
          <ol>{chapters.map((c) => <li key={c.story.id}><a href={`#${c.story.id}`}>{c.story.title}</a></li>)}</ol>
        </nav>

        {chapters.map((c) => (
          <section key={c.story.id} id={c.story.id} className={styles.chapter}>
            <img src={c.question.print} alt="" width={1200} height={860} />
            <h2>{c.story.title}</h2>
            <p className={styles.asked}>{c.question.textEn}</p>
            {(c.when || c.place) && <p className={styles.when}>{[c.when, c.place].filter(Boolean).join(" · ")}</p>}
            <audio controls preload="none" src={c.story.audio} aria-label={`${person.familyName} tells “${c.story.title}”`} />
            <div className={styles.prose}>{read(c.story).map((p, i) => <p key={i}>{p.by && <b>{p.by}: </b>}{p.text}</p>)}</div>
            {c.story.language !== "English" && (
              <div className={styles.own} lang={c.story.lang} dir="auto">
                <h3 lang="en" dir="ltr">In their own words</h3>
                {c.story.segments.map((s, i) => <p key={i} dir="auto">{s.by && <b>{s.by}: </b>}{s.text}</p>)}
              </div>
            )}
            {family.joined && <LeaveOut story={c.story.id} out={false} />}
          </section>
        ))}

        <footer className={styles.last}>
          <p>{chapters.length === 1 ? "1 story" : `${chapters.length} stories`}, {seconds < 90 ? `${seconds} seconds` : `${Math.round(seconds / 60)} minutes`} of {person.familyName}’s voice</p>
          <p>Written from recordings, with help from Sarvam AI</p>
        </footer>
      </article>

      {out.length > 0 && (
        <section className={styles.bar}>
          <h2>Left out of the book</h2>
          {out.map((c) => <div key={c.story.id}><p>{c.story.title}</p><LeaveOut story={c.story.id} out /></div>)}
        </section>
      )}
    </main>
  );
}
