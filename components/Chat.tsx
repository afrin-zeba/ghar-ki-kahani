"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { deleteMessage, startNote, swapQuestion } from "@/app/actions";
import { canJoin } from "@/lib/people";
import { calm } from "@/lib/stage";
import type { Family, Message } from "@/lib/types";
import { Asked } from "./Asked";
import { Disc } from "./Disc";
import { upload } from "./upload";
import { clock, useMic } from "./useMic";
import { useSend } from "./useSend";
import { useWeek } from "./Week";
import styles from "./Chat.module.css";

type Draft = Message & { state?: "sending" | "failed"; error?: string; sound?: Blob; seconds?: number };
export type News = { version: string; full: boolean; earlier?: string };
const NOTE = 120; // seconds

function VoiceNote({ src, from }: { src: string; from: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [part, setPart] = useState(0);
  const press = () => {
    const a = audio.current!;
    if (playing) return a.pause();
    // The address is new after every refresh. Taking it only here keeps a note that is playing from starting again.
    if (!a.src || a.error || a.ended || !a.currentTime) a.src = src;
    a.play().catch(() => {});
  };
  return (
    <span className={styles.note}>
      <button type="button" aria-label={`${playing ? "Pause" : "Play"} voice note from ${from}`} onClick={press}>
        <svg viewBox="0 0 24 24" width="20" aria-hidden="true"><path fill="currentColor" d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} /></svg>
      </button>
      <span className={styles.track}><i style={{ scale: `${part} 1` }} /></span>
      <span>Voice note</span>
      <audio ref={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPart(0)}
        onTimeUpdate={(e) => setPart(e.currentTarget.currentTime / e.currentTarget.duration || 0)} />
    </span>
  );
}

/** The day and time where the reader is. Only their browser knows that, so the server leaves it empty. */
function When({ at }: { at: string }) {
  const shown = useSyncExternalStore(() => () => {}, () => {
    const d = new Date(at), recent = Date.now() - d.getTime() < 6 * 864e5;
    const day = d.toLocaleDateString("en-GB", recent ? { weekday: "short" } : { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
    return `${day} ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}`;
  }, () => "");
  return <time dateTime={at}>{shown}</time>;
}

/** Asks for news while the page is in view: every 2 seconds for a minute after someone writes, else every 5 seconds, then less and less often, down to once a minute when nothing happens for 10 minutes. Every ask costs hosting credits. */
function useNews(familyId: string, news: News | undefined) {
  const router = useRouter();
  const talked = useRef(0); // when someone last wrote
  const seen = useRef({ version: "", at: 0 });
  useEffect(() => { seen.current = { version: news?.version ?? "", at: Date.now() }; }, [news]);
  const real = !!news;
  useEffect(() => {
    if (!real) return;
    let busy = false, over = false, lively = Date.now(), timer: ReturnType<typeof setTimeout>;
    const pause = () => (Date.now() - talked.current < 60_000 ? 2000 : Math.min(60_000, Math.max(5000, (Date.now() - lively) / 10)));
    const ask = async () => {
      clearTimeout(timer);
      if (over || busy || document.hidden) return; // coming back to the page asks again
      busy = true;
      try {
        if (Date.now() - seen.current.at > 50 * 60_000) router.refresh(); // links to audio last an hour
        else {
          const r = await fetch(`/f/${familyId}/news`);
          if (r.status === 401) over = true;
          if (r.ok && (await r.text()) !== seen.current.version) { lively = talked.current = Date.now(); router.refresh(); }
        }
      } catch {} // no connection: ask again
      busy = false;
      if (!over) timer = setTimeout(ask, pause());
    };
    // Someone is here: back to every 5 seconds, and at once if it had slowed down.
    const touched = () => { const slow = pause() > 5000; lively = Date.now(); if (slow) ask(); };
    const back = () => { lively = Date.now(); ask(); };
    ask(); // the page may have been loaded ahead, up to 5 minutes ago
    const signs = ["pointerdown", "pointermove", "keydown", "scroll"];
    for (const sign of signs) addEventListener(sign, touched, { passive: true });
    document.addEventListener("visibilitychange", back);
    return () => {
      over = true;
      clearTimeout(timer);
      for (const sign of signs) removeEventListener(sign, touched);
      document.removeEventListener("visibilitychange", back);
    };
  }, [real, familyId, router]);
  return talked;
}

/** Follows the newest message, unless someone is reading older ones: then what they read stays where it is. */
function useScroll(messages: Message[]) {
  const talk = useRef<HTMLOListElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const reading = useRef<{ item: Element; top: number }>(null);
  const count = useRef(messages.length);
  useEffect(() => {
    let last = scrollY;
    const note = () => {
      const up = scrollY < last;
      last = scrollY;
      if (innerHeight + scrollY > document.documentElement.scrollHeight - 80) reading.current = null;
      else if (up || reading.current) {
        const item = [...talk.current!.children].find((li) => li.getBoundingClientRect().bottom > 200);
        reading.current = item ? { item, top: item.getBoundingClientRect().top } : null;
      }
    };
    addEventListener("scroll", note, { passive: true });
    return () => removeEventListener("scroll", note);
  }, []);
  useLayoutEffect(() => {
    const at = reading.current;
    if (at?.item.isConnected) scrollBy({ top: at.item.getBoundingClientRect().top - at.top, behavior: "instant" });
    else if (!at) end.current!.scrollIntoView({ block: "end", behavior: messages.length > count.current && !calm() ? "smooth" : "auto" });
    count.current = messages.length;
  }, [messages]);
  return { talk, end, follow: () => { reading.current = null; } };
}

export function Chat({ family, news }: { family: Family; news?: News }) {
  const [drafts, setDrafts] = useState<Draft[]>([]); // on the sample these are all there is
  const messages = useMemo<Draft[]>(() => [...family.messages, ...drafts.filter((d) => !family.messages.some((m) => m.id === d.id))], [family.messages, drafts]);
  const { asked, unasked, swap } = useWeek(family);
  const { error, send: save } = useSend();
  const erase = useSend();
  const picker = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const { talk, end, follow } = useScroll(messages);
  const talked = useNews(family.id, news);
  const [current, showNow] = useOptimistic(asked[0]);
  // Once a message is saved the page shows the saved one. Forgetting the draft lets it be deleted for good.
  useEffect(() => { setDrafts((all) => (all.some((d) => family.messages.some((m) => m.id === d.id)) ? all.filter((d) => !family.messages.some((m) => m.id === d.id)) : all)); }, [family.messages]);

  const [note, setNote] = useState<{ sound: Blob; seconds: number; url: string }>(); // recorded, not yet sent
  const micButton = useRef<HTMLButtonElement>(null);
  const mic = useMic(NOTE, (sound, seconds) => setNote({ sound, seconds, url: URL.createObjectURL(sound) }));
  const doneNote = () => { setNote(undefined); requestAnimationFrame(() => micButton.current?.focus()); };

  const line = useRef(Promise.resolve()), unsent = useRef(0);
  const mark = (d: Draft, change: Partial<Draft>) => setDrafts((all) => all.map((x) => (x.id === d.id ? { ...x, ...change } : x)));
  /** One after another, so they are saved in the order they were written. */
  const deliver = (d: Draft) => {
    talked.current = Date.now();
    mark(d, { state: "sending", error: undefined });
    if (d.sound) return void carry(d); // a long upload holds nobody up
    unsent.current++;
    line.current = line.current.then(() => carry(d)).then((saved) => {
      // Never after a failure: without a connection a refresh leaves the page, and the words are lost.
      if (!--unsent.current && saved) router.refresh();
    });
  };
  const carry = async (d: Draft) => {
    let problem: string | undefined;
    try {
      if (d.sound) {
        const made = await startNote(family.id, d.id, d.seconds!, d.sound.size);
        problem = made.error;
        if (made.url) await upload(made.url, d.sound, () => {}, () => {});
        if (!problem) router.refresh();
      } else {
        const r = await fetch(`/f/${family.id}/say`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id, words: d.text }) });
        problem = (await r.json()).error;
      }
    } catch { problem = "Check your connection and try again."; }
    mark(d, problem ? { state: "failed", error: problem } : { state: undefined });
    return !problem;
  };
  const add = (d: Partial<Draft>) => {
    const draft: Draft = { id: crypto.randomUUID(), fromId: family.meId!, ...(news ? { at: new Date().toISOString() } : { time: "Now" }), ...d };
    follow();
    setDrafts((all) => [...all, draft]);
    if (news) deliver(draft);
  };

  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get("text")).trim();
    if (!text || !family.meId) return;
    add({ text });
    form.reset();
  };

  const remove = (m: Message) => {
    if (!confirm(m.text ? "Delete this message for everyone? This cannot be undone." : "Delete this voice note for everyone? This cannot be undone.")) return;
    erase.send(() => deleteMessage(family.id, m.id, !m.text), () => {
      setDrafts((all) => all.filter((d) => d.id !== m.id)); // it may have been saved only just now
      talk.current!.focus({ preventScroll: true });
    });
  };

  const [opened] = useState(family.messages.at(-1)?.id);
  const newest = family.messages.at(-1);
  const heard = news && newest && newest.id !== opened && newest.fromId !== family.meId
    ? newest.notice ? newest.text : `${family.people.find((p) => p.id === newest.fromId)!.familyName}: ${newest.text ?? (newest.audio !== undefined ? "Voice note" : "A new story")}` : "";

  const choose = (id: string) => {
    picker.current!.close();
    follow();
    if (family.joined) return save(() => { showNow(unasked.find((q) => q.id === id)!); return swapQuestion(family.id, id); });
    swap(id);
    add({ notice: true, text: `You changed this week’s question to “${unasked.find((q) => q.id === id)!.title}”` });
  };

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <div className={styles.name}>
        <h1>{family.people.length ? `The ${family.name} family` : "Family chat"}</h1>
        {family.people.length > 0 && <p className="muted">{family.people.filter(canJoin).length} people</p>}
        </div>
      {family.meId && current && (
        <section className={styles.week} aria-label="This week’s question">
          <div aria-live="polite">
            <h2>{current.title}</h2>
            {family.joined ? <Asked question={current} /> : <p>{current.textEn}</p>}
          </div>
          <div className={styles.ways}>
            <Link className="btn" href={`/f/${family.id}/record?q=${current.id}`}>Answer</Link>
            <button type="button" className="btn quiet" onClick={() => picker.current!.showModal()}>Change question</button>
          </div>
        </section>
      )}
      {(error || erase.error || mic.problem) && <p role="alert" className={styles.early}>{error || erase.error || mic.problem}</p>}
      </header>
      <dialog ref={picker} className={styles.picker} aria-labelledby="pick" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div>
          <header>
            <h2 id="pick">Choose another question</h2>
            <button type="button" className="btn quiet" onClick={() => picker.current!.close()}>Close</button>
          </header>
          <p className="muted">It changes for the whole family. Stories already told stay where they are.</p>
          <ul>
            {unasked.map((q) => (
              <li key={q.id}><button type="button" onClick={() => choose(q.id)}><b>{q.title}</b>{family.joined && q.text !== q.textEn && <span lang={q.lang}>{q.text}</span>}<span>{q.textEn}</span></button></li>
            ))}
          </ul>
        </div>
      </dialog>
      <p className="sr" role="status">{heard}</p>
      {news?.earlier && <Link className={`${styles.earlier} btn quiet`} replace scroll={false} href={`?from=${encodeURIComponent(news.earlier)}`}>Show earlier</Link>}
      {!messages.length && (
        <div className={styles.empty}>
          <p>It is quiet in here. Invite your family to start talking.</p>
          <Link className="btn" href={`/start?f=${family.id}&step=invite`}>Invite family</Link>
        </div>
      )}
      <ol ref={talk} tabIndex={-1} className={styles.talk} aria-live={news ? undefined : "polite"}>
        {messages.map((m, i) => {
          if (m.notice) return <li key={m.id} className={styles.notice}>{m.text}</li>;
          const from = family.people.find((p) => p.id === m.fromId)!;
          const mine = m.fromId === family.meId;
          const story = family.stories.find((s) => s.id === m.storyId);
          const print = story && family.questions.find((q) => q.id === story.questionId)?.print;
          const again = messages[i - 1]?.fromId === m.fromId && !messages[i - 1].notice && (!m.at || !messages[i - 1].at || Date.parse(m.at) - Date.parse(messages[i - 1].at!) < 10 * 60_000);
          return (
            <li key={m.id} data-mine={mine || undefined} data-again={again || undefined}>
              {!mine && <span className={styles.who}>{!again && <Disc person={from} size={42} />}</span>}
              <div className={styles.said}>
                {!again && <p className={styles.by}>{mine ? "You" : from.familyName} <span>{m.at ? <When at={m.at} /> : m.time}</span></p>}
                {m.text && <p className={styles.bubble}>{m.text}</p>}
                {m.audio !== undefined && <div className={styles.bubble}><VoiceNote src={m.audio} from={from.familyName} /></div>}
                {story && (
                  <Link className={styles.story} href={`/f/${family.id}/q/${story.questionId}?play=${story.id}`}>
                    <img src={print} alt="" width={1200} height={860} loading="lazy" />
                    <b>{story.title}</b>
                    <span>Hear the story</span>
                  </Link>
                )}
                {m.state === "sending" && <p className={`${styles.small} ${styles.late}`}>Sending</p>}
                {m.state === "failed" && <p role="alert" className={styles.small}>Not sent. {m.error} <button type="button" onClick={() => deliver(m)}>Try again</button></p>}
                {news && mine && !m.state && !story && <p className={styles.small}><button type="button" aria-label={m.text ? `Delete message: ${m.text.slice(0, 40)}` : "Delete voice note"} disabled={erase.busy} onClick={() => remove(m)}>Delete</button></p>}
              </div>
            </li>
          );
        })}
      </ol>
      {news?.full && <p className={`${styles.early} muted`}>Your family’s space for voice notes is full. Delete an old one to send a new one.</p>}
      <div ref={end} className={styles.end} />
      {family.meId && (
        <form className={styles.write} onSubmit={send} hidden={mic.state === "recording" || !!note}>
          <label className="sr" htmlFor="text">Message</label>
          <input id="text" name="text" autoComplete="off" maxLength={2000} placeholder="Message the family" />
          {news && !news.full && (
            <button type="button" className={styles.mic} ref={micButton} aria-label="Record a voice note" disabled={mic.state === "asking"} onClick={mic.record}>
              <svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
            </button>
          )}
          <button className="btn">Send</button>
        </form>
      )}
      {mic.state === "recording" && (
        <div className={styles.write} role="group" aria-label="Voice note">
          <p className={styles.live}><i /><span role="timer">{clock(mic.seconds)}</span> <span className="muted">of {clock(NOTE)}</span></p>
          <button type="button" className="btn" autoFocus onClick={mic.stop}>Stop</button>
        </div>
      )}
      {note && mic.state !== "recording" && (
        <div className={styles.write} role="group" aria-label="Voice note">
          <VoiceNote src={note.url} from="you" />
          <button type="button" className="btn quiet" onClick={() => { URL.revokeObjectURL(note.url); doneNote(); }}>Discard</button>
          <button type="button" className="btn" autoFocus onClick={() => { add({ audio: note.url, sound: note.sound, seconds: note.seconds }); doneNote(); }}>Send</button>
        </div>
      )}
    </main>
  );
}
