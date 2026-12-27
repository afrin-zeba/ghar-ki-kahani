"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { swapQuestion } from "@/app/actions";
import { canJoin } from "@/lib/people";
import { calm } from "@/lib/stage";
import type { Family, Message } from "@/lib/types";
import { Asked } from "./Asked";
import { Disc } from "./Disc";
import { useSend } from "./useSend";
import { useWeek } from "./Week";
import styles from "./Chat.module.css";

function VoiceNote({ src, from }: { src: string; from: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [part, setPart] = useState(0);
  return (
    <span className={styles.note}>
      <button type="button" aria-label={`${playing ? "Pause" : "Play"} voice note from ${from}`} onClick={() => (playing ? audio.current!.pause() : audio.current!.play().catch(() => {}))}>
        <svg viewBox="0 0 24 24" width="20" aria-hidden="true"><path fill="currentColor" d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} /></svg>
      </button>
      <span className={styles.track}><i style={{ scale: `${part} 1` }} /></span>
      <span>Voice note</span>
      <audio ref={audio} src={src} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPart(0)}
        onTimeUpdate={(e) => setPart(e.currentTarget.currentTime / e.currentTarget.duration || 0)} />
    </span>
  );
}

export function Chat({ family }: { family: Family }) {
  const [messages, setMessages] = useState<Message[]>(family.messages);
  const { asked, unasked, swap } = useWeek(family);
  const { busy, error, send: save } = useSend();
  const picker = useRef<HTMLDialogElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const count = useRef(messages.length);
  useEffect(() => {
    end.current!.scrollIntoView({ block: "end", behavior: messages.length > count.current && !calm() ? "smooth" : "auto" });
  }, [messages]);

  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get("text")).trim();
    if (!text || !family.meId) return;
    setMessages([...messages, { id: crypto.randomUUID(), fromId: family.meId, time: "Now", text }]);
    form.reset();
  };

  const choose = (id: string) => {
    picker.current!.close();
    if (family.joined) return save(() => swapQuestion(family.id, id));
    swap(id);
    setMessages([...messages, { id: crypto.randomUUID(), fromId: family.meId!, time: "Now", notice: true, text: `You changed this week’s question to “${unasked.find((q) => q.id === id)!.title}”` }]);
  };

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <div className={styles.name}>
        <h1>{family.people.length ? `The ${family.name} family` : "Family chat"}</h1>
        {family.people.length > 0 && <p className="muted">{family.people.filter(canJoin).length} people</p>}
        </div>
      {family.meId && asked[0] && (
        <section className={styles.week} aria-label="This week’s question">
          <div aria-live="polite">
            <h2>{asked[0].title}</h2>
            {family.joined ? <Asked question={asked[0]} /> : <p>{asked[0].textEn}</p>}
          </div>
          <div className={styles.ways}>
            <Link className="btn" href={`/f/${family.id}/record?q=${asked[0].id}`}>Answer</Link>
            <button type="button" className="btn quiet" onClick={() => picker.current!.showModal()}>{busy ? "Changing…" : "Change question"}</button>
          </div>
        </section>
      )}
      {error && <p role="alert" className={styles.early}>{error}</p>}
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
      {family.joined && <p className={`${styles.early} muted`}>Chat is still being built. Messages you write here are not saved or seen by others yet.</p>}
      {!messages.length && (
        <div className={styles.empty}>
          <p>It is quiet in here. Invite your family to start talking.</p>
          <Link className="btn" href={`/start?f=${family.id}&step=invite`}>Invite family</Link>
        </div>
      )}
      <ol className={styles.talk} aria-live="polite">
        {messages.map((m, i) => {
          if (m.notice) return <li key={m.id} className={styles.notice}>{m.text}</li>;
          const from = family.people.find((p) => p.id === m.fromId)!;
          const mine = m.fromId === family.meId;
          const story = family.stories.find((s) => s.id === m.storyId);
          const print = story && family.questions.find((q) => q.id === story.questionId)?.print;
          const again = messages[i - 1]?.fromId === m.fromId && !messages[i - 1].notice;
          return (
            <li key={m.id} data-mine={mine || undefined} data-again={again || undefined}>
              {!mine && <span className={styles.who}>{!again && <Disc person={from} size={42} />}</span>}
              <div className={styles.said}>
                {!again && <p className={styles.by}>{mine ? "You" : from.familyName} <span>{m.time}</span></p>}
                {m.text && <p className={styles.bubble}>{m.text}</p>}
                {m.audio && <div className={styles.bubble}><VoiceNote src={m.audio} from={from.familyName} /></div>}
                {story && (
                  <Link className={styles.story} href={`/f/${family.id}/q/${story.questionId}?play=${story.id}`}>
                    <img src={print} alt="" width={1200} height={860} loading="lazy" />
                    <b>{story.title}</b>
                    <span>Hear the story</span>
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div ref={end} className={styles.end} />
      {family.meId && (
        <form className={styles.write} onSubmit={send}>
          <label className="sr" htmlFor="text">Message</label>
          <input id="text" name="text" autoComplete="off" maxLength={2000} placeholder="Message the family" />
          <button className="btn">Send</button>
        </form>
      )}
    </main>
  );
}
