"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { Family, Question } from "@/lib/types";
import { Asked } from "./Asked";
import { RecordPlayer } from "./RecordPlayer";
import { Scrapbook } from "./Scrapbook";
import { StoryRow } from "./StoryRow";
import { useWeek } from "./Week";
import styles from "./QuestionView.module.css";

export function QuestionView({ family, question }: { family: Family; question: Question }) {
  const week = useWeek(family).asked.find((q) => q.id === question.id)?.week ?? "Not asked yet";
  const router = useRouter();
  const search = useSearchParams();
  const stories = family.stories.filter((s) => s.questionId === question.id);
  const find = (key: string) => stories.find((s) => s.id === search.get(key) && s.status === "ready");
  const reading = find("read"), playing = find("play");
  const here = `/f/${family.id}/q/${question.id}`;
  const close = () => history.replaceState(null, "", here);
  // Opening a story no longer loads the page again, and links to audio last an hour.
  useEffect(() => { const t = setTimeout(() => router.refresh(), 50 * 60_000); return () => clearTimeout(t); }, [family, router]);

  return (
    <>
      <main className={styles.page} inert={!!(reading || playing)}>
        <div className={styles.backdrop} style={{ backgroundImage: `url(${question.print})` }} />
        <div className={styles.inner}>
          <Link href={`/f/${family.id}`} className={styles.back}>← All questions</Link>
          <header className={styles.head}>
            <img src={question.print} alt="" width={1200} height={860} className={styles.print} />
            <div>
              <p className="muted">{week}</p>
              <h1>{question.title}</h1>
              <Asked question={question} className={styles.asked} />
              <Link href={`/f/${family.id}/record?q=${question.id}`} className={`${styles.add} btn quiet`}>Add your answer</Link>
            </div>
          </header>
          {stories.length ? (
            <ul className={styles.stories}>{stories.map((s) => <StoryRow key={s.id} family={family} story={s} />)}</ul>
          ) : (
            <p className={styles.none}>Nobody has answered yet. The first story could be yours.</p>
          )}
        </div>
      </main>
      {reading && <Scrapbook key={reading.id} family={family} question={question} story={reading} onClose={close} listenHref={`${here}?play=${reading.id}&auto=1`} />}
      {playing && <RecordPlayer key={playing.id} family={family} question={question} story={playing} start={Number(search.get("p")) || 0} auto={search.has("auto")} onClose={close} readHref={`${here}?read=${playing.id}`} />}
    </>
  );
}
