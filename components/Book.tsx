"use client";

import Link from "next/link";
import { leaveOut } from "@/app/actions";
import type { Family, Person } from "@/lib/types";
import styles from "./Book.module.css";
import { useSend } from "./useSend";

/** On a person's page: open their book, or say how many stories it still needs. */
export function OpenBook({ family, person }: { family: Family; person: Person }) {
  const told = family.stories.filter((s) => s.speakerId === person.id && s.status === "ready").length;
  if (!told) return null;
  return told < 3
    ? <p className={`muted ${styles.missing}`}>{told === 2 ? "One more story" : "2 more stories"} and {person.familyName} can have a book.</p>
    : <p className={styles.missing}><Link className="btn quiet" href={`/f/${family.id}/book/${person.id}`}>Open {person.familyName}’s book</Link></p>;
}

export const PrintBook = () => <button type="button" className="btn" onClick={() => print()}>Print or save as PDF</button>;

export function LeaveOut({ story, out }: { story: string; out: boolean }) {
  const { busy, error, send } = useSend();
  return (
    <div className={styles.edit}>
      <button type="button" disabled={busy} onClick={() => send(() => leaveOut(story, !out))}>{out ? "Put it back" : "Leave this out of the book"}</button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
