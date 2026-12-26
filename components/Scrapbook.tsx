"use client";

import Link from "next/link";
import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Family, Question, Story } from "@/lib/types";
import { Overlay } from "./Overlay";
import styles from "./Scrapbook.module.css";

/**
 * Faces run right, left, right, left. Face 0 is the cover, 1 its inside, and so on.
 * Wide screens show both open pages; phones slide between them.
 */
export function Scrapbook({ family, question, story, onClose, listenHref }: { family: Family; question: Question; story: Story; onClose: () => void; listenHref: string }) {
  const [face, setFace] = useState(0);
  const [swipe, setSwipe] = useState<number>();
  const teller = family.people.find((p) => p.id === story.speakerId)!;
  const event = story.events[0];

  // shortcut: one paragraph per page, clipped if very long; split by length once real transcripts arrive.
  const faces: ReactNode[] = [
    <div key="cover" className={styles.coverIn}>
      <span className={styles.plate}><span>{question.title}</span></span>
      <span className={styles.coverBy}>as told by {teller.familyName}</span>
    </div>,
    <div key="asked" className={styles.centre}>
      <p className={styles.lead}>{question.textEn}</p>
      {event && (event.place || event.dateText) && <p className={styles.ticket}><b>{event.place}</b><span>{event.dateText}</span></p>}
    </div>,
    <div key="title" className={styles.centre}>
      <h2>{story.title}</h2>
      <p className={styles.lead}>{story.summary}</p>
    </div>,
    ...story.segments.map((s, i) => <div key={i} className={styles.prose}><p className={i ? undefined : styles.first}>{s.by && <b>{s.by}: </b>}{s.textEn}</p></div>),
    <div key="teller" className={styles.centre}>
      <p className={styles.sign}>{teller.familyName}</p>
      <p>{story.language === "English" ? "Told in English." : `Told in ${story.language}, translated to English.`}</p>
      <Link href={listenHref} scroll={false} replace className={styles.listen}>Hear {teller.familyName}&rsquo;s own voice</Link>
    </div>,
  ];
  // Every leaf has two sides, so the back cover must land on an even count.
  if (faces.length % 2 === 0) faces.push(<div key="end" className={styles.centre}><p className={styles.sign}>The end</p></div>);
  faces.push(<div key="back" />);
  const end = faces.length - 1;

  useEffect(() => {
    // The cover opens by itself once the book has landed.
    const t = setTimeout(() => setFace((f) => f || 1), 1250);
    return () => clearTimeout(t);
  }, []);

  const spreadOf = (i: number) => Math.ceil(i / 2);
  const turn = (step: 1 | -1) => setFace((f) => {
    const next = matchMedia("(max-width: 819px)").matches ? f + step : (spreadOf(f) + step) * 2 - 1;
    return Math.min(end, Math.max(0, next));
  });
  const keys = (e: KeyboardEvent) => { if (e.key === "ArrowRight") turn(1); if (e.key === "ArrowLeft") turn(-1); };
  const lift = (e: PointerEvent) => {
    if (swipe === undefined) return;
    const dx = e.clientX - swipe;
    setSwipe(undefined);
    if (Math.abs(dx) > 45) turn(dx < 0 ? 1 : -1);
  };

  return (
    <Overlay label={`${story.title}, in English`} onClose={onClose}>
      <div className={styles.stage} onKeyDown={keys} onPointerDown={(e) => setSwipe(e.clientX)} onPointerUp={lift} onPointerCancel={() => setSwipe(undefined)}>
        <div className={styles.table}>
          <div className={styles.book} data-side={face % 2 ? "left" : "right"} data-at={face === 0 ? "front" : face === end ? "back" : "open"}>
            {Array.from({ length: faces.length / 2 }, (_, leaf) => {
              const turned = face > leaf * 2;
              return (
                <div key={leaf} className={styles.leaf} data-turned={turned || undefined} style={{ transform: `translateZ(${(turned ? leaf : -leaf) * 1.5}px) rotateY(${turned ? -180 : 0}deg)` }}>
                  {[leaf * 2, leaf * 2 + 1].map((i) => (
                    <div key={i} className={`${styles.face} ${i % 2 ? styles.back : styles.front} ${i === 0 || i === end ? styles.cover : ""}`} inert={spreadOf(i) !== spreadOf(face)}>
                      {faces[i]}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <div className={styles.turns}>
          <button type="button" onClick={() => turn(-1)} disabled={face === 0} aria-label="Previous page">←</button>
          <span aria-live="polite">{face === 0 ? "Cover" : face === end ? "The end" : `Page ${face} of ${end - 1}`}</span>
          <button type="button" onClick={() => turn(1)} disabled={face === end} aria-label="Next page">→</button>
        </div>
      </div>
    </Overlay>
  );
}
