"use client";

import Link from "next/link";
import { useState } from "react";
import type { Family, Story } from "@/lib/types";
import { Disc } from "./Disc";
import styles from "./StoryRow.module.css";

/** One told story, with the two ways in. Used on question and person pages. */
export function StoryRow({ family, story, onPersonPage }: { family: Family; story: Story; onPersonPage?: boolean }) {
  const [retrying, setRetrying] = useState(false);
  const teller = family.people.find((p) => p.id === story.speakerId)!;
  const question = family.questions.find((q) => q.id === story.questionId)!;
  const href = `/f/${family.id}/q/${story.questionId}`;
  const status = retrying ? "processing" : story.status;

  return (
    <li className={styles.row}>
      {onPersonPage
        ? <Link href={href} aria-label={question.title} className={styles.print}><img src={question.print} alt="" width={1200} height={860} /></Link>
        : <Link href={`/f/${family.id}/person/${teller.id}`} aria-label={`About ${teller.familyName}`} className={styles.who}><Disc person={teller} size={64} /></Link>}
      <div className={styles.text}>
        <p className="muted">
          {onPersonPage ? question.title : teller.familyName}
          {status === "ready" && <> · {story.durationSeconds} sec · {story.language}</>}
          {story.isNew && <span className={styles.new}>New</span>}
        </p>
        <h2>{story.title}</h2>
        {status === "ready" && <p>{story.summary}</p>}
        {status === "processing" && <p role="status" className={styles.working}>Writing this story down. It will be ready in a few minutes.</p>}
        {status === "failed" && <p role="alert">This recording could not be written down. The audio is safe.</p>}
      </div>
      {status === "ready" && (
        <div className={styles.ways}>
          <Link className="btn quiet" scroll={false} href={`${href}?read=${story.id}`}>Read in English</Link>
          <Link className="btn" scroll={false} href={`${href}?play=${story.id}`}>Listen{story.language !== "English" && ` in ${story.language}`}</Link>
        </div>
      )}
      {status === "failed" && <div className={styles.ways}><button type="button" className="btn quiet" onClick={() => setRetrying(true)}>Try again</button></div>}
    </li>
  );
}
