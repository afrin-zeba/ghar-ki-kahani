"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { search } from "@/app/actions";
import { searchSample, type Passage } from "@/lib/search";
import type { Family } from "@/lib/types";
import styles from "./Search.module.css";
import { useSend } from "./useSend";

type Found = { words: string; passages: Passage[]; exactOnly?: boolean };
// The last search, so that coming back from a story still shows it. Only in this tab's memory: never saved.
const last: Record<string, Found | undefined> = {};

export function Search({ family }: { family: Family }) {
  const [words, setWords] = useState(last[family.id]?.words ?? "");
  const [found, setFound] = useState(last[family.id]);
  const { busy, error, send } = useSend();
  const show = (f: Found) => setFound(last[family.id] = f);
  const look = (typed: string) => {
    if (!typed.trim() || busy) return;
    setWords(typed);
    if (!family.joined) return show({ words: typed, passages: searchSample(family, typed) });
    send(() => search(family.id, typed), (r) => show({ words: typed, passages: r.passages ?? [], exactOnly: r.exactOnly }));
  };
  const examples = family.joined ? ["first job", "shaadi ki baarish", "a childhood game"] : ["saree", "radio", "mangoes"];

  return (
    <>
      <form className={styles.form} onSubmit={(e: FormEvent) => { e.preventDefault(); look(words); }}>
        <label className="sr" htmlFor="words">What do you remember?</label>
        <input id="words" type="search" enterKeyHint="search" maxLength={200} value={words} onChange={(e) => setWords(e.target.value)} placeholder="What do you remember?" autoComplete="off" />
        <button className="btn" disabled={busy || !words.trim()}>{busy ? "Looking" : "Search"}</button>
      </form>
      <p className={styles.note}>{family.joined ? "Any language works. Your words go to Sarvam AI to be understood, and are not saved." : "In this sample, search finds exact words. In your own family it also understands meaning, in any language."}</p>
      <div role="status">
        {error ? <p className={styles.error}>{error}</p>
          : !found ? (
            <div className={styles.examples}>
              <p>Try one of these</p>
              {examples.map((e) => <button key={e} type="button" className="btn quiet" disabled={busy} onClick={() => look(e)}>{e}</button>)}
            </div>
          )
          : <h2 className={styles.count}>{!found.passages.length ? `Nothing close to “${found.words}”` : found.passages.length === 1 ? `1 moment for “${found.words}”` : `${found.passages.length} moments for “${found.words}”`}</h2>}
        {!error && found?.exactOnly && <p className={styles.note}>Search by meaning is not answering right now, so this looked for your exact words only.</p>}
        {!error && found && !found.passages.length && <p className="muted">Try other words, or a name or place from the story. A new story can be found a few minutes after it is ready.</p>}
      </div>
      {!error && !!found?.passages.length && (
        <ol className={styles.found} aria-busy={busy}>
          {found.passages.map((p) => (
            <li key={p.storyId + p.n}>
              <p className="muted">{p.who} · {p.title}</p>
              <p className={styles.said}>{p.textEn}</p>
              {p.text !== p.textEn && <p className={styles.own} lang={p.lang} dir="auto">{p.text}</p>}
              <Link className="btn quiet" href={`/f/${family.id}/q/${p.questionId}?play=${p.storyId}&p=${p.n}&auto=1`}>Hear this part</Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
