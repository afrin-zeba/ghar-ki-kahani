"use client";

import Link from "next/link";
import { useState } from "react";
import { retryStory } from "@/app/actions";
import type { Family, Story } from "@/lib/types";
import { Disc } from "./Disc";
import { EditStory } from "./EditStory";
import styles from "./StoryRow.module.css";
import { useSend } from "./useSend";

/** One told story, with the two ways in. Used on question and person pages. */
export function StoryRow({ family, story, onPersonPage }: { family: Family; story: Story; onPersonPage?: boolean }) {
  const [retrying, setRetrying] = useState(false); // the sample only pretends
  const { busy, error, send } = useSend();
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
          {status === "ready" && <> · {story.durationSeconds < 60 ? `${story.durationSeconds} sec` : `${Math.round(story.durationSeconds / 60)} min`} · {story.language}</>}
          {story.isNew && <span className={styles.new}>New</span>}
        </p>
        {story.title && <h2>{story.title}</h2>}
        {status === "ready" && <p>{story.summary}</p>}
        {status === "processing" && <p role="status" className={styles.working}>Writing this story down. It will be ready in a few minutes.</p>}
        {status === "waiting" && <p role="status">The recording is safe. So many stories came in today that this one will be written down tomorrow.</p>}
        {status === "silent" && <p>No words could be heard in this recording. Listen to it, then record again a little closer.</p>}
        {status === "failed" && <p role="alert">This recording could not be written down. The audio is safe.</p>}
        {error && <p role="alert">{error}</p>}
        {family.joined && status !== "ready" && story.audio && <audio controls preload="none" src={story.audio} aria-label={`${teller.familyName}’s recording`} />}
      </div>
      {status === "ready" && (
        <div className={styles.ways}>
          <Link className="btn quiet" scroll={false} href={`${href}?read=${story.id}`}>Read in English</Link>
          <Link className="btn" scroll={false} href={`${href}?play=${story.id}`}>Listen{story.language !== "English" && ` in ${story.language}`}</Link>
        </div>
      )}
      {status === "failed" && <div className={styles.ways}><button type="button" className="btn quiet" disabled={busy} onClick={() => (family.joined ? send(() => retryStory(story.id)) : setRetrying(true))}>Try again</button></div>}
      {family.joined && <EditStory family={family} story={story} />}
    </li>
  );
}
