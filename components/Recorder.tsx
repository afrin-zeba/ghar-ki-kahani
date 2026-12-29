"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startStory } from "@/app/actions";
import { inLanguage } from "@/lib/language";
import type { Family } from "@/lib/types";
import { Asked } from "./Asked";
import { Language } from "./Language";
import { People } from "./People";
import { upload } from "./upload";
import { clock, useMic } from "./useMic";
import { useWeek } from "./Week";
import styles from "./Recorder.module.css";

const LIMIT = 20 * 60, LARGEST = 25 * 1024 * 1024;

const ending = (type: string) => (/webm/.test(type) ? ".webm" : /ogg|opus/.test(type) ? ".ogg" : /mpeg/.test(type) ? ".mp3" : /wav/.test(type) ? ".wav" : ".m4a");

/** Seconds, or nothing when this browser cannot tell. */
const lengthOf = (file: Blob) => new Promise<number | undefined>((done) => {
  const probe = new Audio(), url = URL.createObjectURL(file);
  const end = () => { clearTimeout(late); URL.revokeObjectURL(url); done(Number.isFinite(probe.duration) ? probe.duration : undefined); };
  const late = setTimeout(end, 4000);
  probe.preload = "metadata";
  probe.onloadedmetadata = probe.onerror = end;
  probe.src = url;
});

export function Recorder({ family, questionId, startWith }: { family: Family; questionId?: string; startWith?: string }) {
  const { asked, unasked } = useWeek(family);
  // Chosen once: a swap while someone records must not change what they are answering.
  const [question] = useState(() => [...asked, ...unasked].find((q) => q.id === questionId) ?? asked.at(0));
  const [language, setLanguage] = useState(family.language ?? "Hindi"); // for this page only, to show someone else the question
  const [who, setWho] = useState(startWith);
  const [agreed, setAgreed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState("");
  const [audio, setAudio] = useState<Blob>();
  const [sent, setSent] = useState<number>(); // percent, while sending
  const [failed, setFailed] = useState("");
  const place = useRef<string>(undefined); // where this recording is sent, kept so trying again never makes a second story
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [kept, setKept] = useState(false);
  const orb = useRef<HTMLButtonElement>(null);
  const setup = useRef<HTMLFieldSetElement>(null);
  const [early, setEarly] = useState(false); // tapped before both answers were given
  const limit = family.trial ? 300 : LIMIT, minutes = `${limit / 60} minutes`;
  const mic = useMic(limit, (sound, length) => take(sound, length), (level) => (level === undefined ? orb.current?.style.removeProperty("--level") : orb.current?.style.setProperty("--level", level.toFixed(3))));
  const { state } = mic;

  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip); }, [clip]);

  const real = !!family.joined;
  const unsaved = real && !kept && (!!clip || state === "recording");
  useEffect(() => {
    if (!unsaved) return;
    const close = (e: BeforeUnloadEvent) => e.preventDefault();
    const follow = (e: MouseEvent) => {
      const link = (e.target as Element).closest("a[href], [data-leave]");
      if (link && !link.hasAttribute("download") && !confirm("Leave without saving this recording? It will be lost.")) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener("beforeunload", close);
    document.addEventListener("click", follow, true);
    return () => { removeEventListener("beforeunload", close); document.removeEventListener("click", follow, true); };
  }, [unsaved]);

  const take = (blob: Blob, length?: number) => {
    setProblem("");
    if (real && blob.size > LARGEST) return setProblem("This file is larger than 25 MB. Choose a shorter recording.");
    if (real && length && length > (family.trial ? limit : limit + 30)) return setProblem(`This recording is longer than ${minutes}. Choose a shorter one.`);
    if (length) setSeconds(Math.max(1, Math.min(LIMIT, Math.round(length))));
    else setSeconds(Math.max(1, Math.min(LIMIT, Math.round(blob.size / 2000)))); // length unknown: guess from the size of a voice note
    setAudio(blob);
    setClip(URL.createObjectURL(blob));
  };

  const add = async () => {
    if (!real) return setKept(true);
    setFailed("");
    setSent(0);
    try {
      if (!place.current) {
        const made = await startStory(family.id, { question: question!.id, teller: who!, seconds, bytes: audio!.size });
        if (made.error) throw new Error(made.error);
        place.current = made.url;
      }
      await upload(place.current!, audio!, setSent, () => { place.current = undefined; });
      setKept(true);
      router.refresh(); // the family layout now starts writing it down
    } catch (e) {
      const said = (e as Error).message;
      setFailed(/[.]$/.test(said) && !said.startsWith("Failed") ? said : "The recording did not go through. It is still here. Check your connection and try again.");
    }
    setSent(undefined);
  };

  const speaker = family.people.find((p) => p.id === who && !p.deathYear);
  const ready = !!speaker && agreed;
  // On a wide screen the button is always in view.
  useEffect(() => {
    if (ready && matchMedia("(max-width: 999px)").matches) orb.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [ready]);

  const tap = () => {
    if (state === "recording") return mic.stop();
    setProblem("");
    if (ready) return mic.record();
    setEarly(true);
    const missing = setup.current!.querySelector<HTMLElement>(speaker ? "[type=checkbox]" : "[type=radio]")!;
    missing.focus({ preventScroll: true });
    missing.closest("label")!.scrollIntoView({ block: "center" });
  };

  const again = () => {
    if (unsaved && !confirm("Record again? This recording will be lost.")) return;
    place.current = undefined; setFailed(""); setClip(""); setKept(false); setSeconds(0);
  };

  if (family.trial?.recorded && !clip) {
    return (
      <main className="page">
        <h1>You have made your recording</h1>
        <p style={{ margin: "14px 0 24px" }}>Trying it out includes one. Sign in with your email to start your own family and record more.</p>
        <Link className="btn" href="/start">Sign in to record more</Link>
      </main>
    );
  }
  if (!family.people.length) {
    return (
      <main className="page">
        <h1>Who is speaking?</h1>
        <p style={{ margin: "14px 0 24px" }}>Add someone to your family before recording their first story.</p>
        <Link className="btn" href={`/start?f=${family.id}`}>Add a person</Link>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      {question && <div className={styles.backdrop} style={{ backgroundImage: `url(${question.print})` }} />}
      <div className={styles.inner}>
        <header>
          <p className="muted">{question ? question.week || "Not asked yet" : "Any story"}</p>
          <h1>{question?.title ?? "Tell a story"}</h1>
          {question && <Asked question={inLanguage(language, question)} className={styles.asked} />}
          {question && <div className={styles.language}><Language label="Show this question in" value={language} onChange={(e) => setLanguage(e.target.value)} /></div>}
        </header>

        {clip ? (
          <section className={styles.result}>
            <h2>{kept ? (real ? "Saved" : "That one is a keeper") : `${speaker?.familyName}’s recording`}</h2>
            <audio controls src={clip} aria-label="Your recording" />
            {kept
              ? <p role="status">{real ? "We are writing it down. You can leave this page: it carries on whenever someone in the family has the app open." : "Preview: the recording stayed on this device and was not uploaded. It disappears when you leave this page."}</p>
              : sent !== undefined ? <p role="status">{sent < 100 ? `Sending, ${sent}%` : "Almost there"}</p>
              : failed ? <p role="alert" className={styles.problem}>{failed}</p>
              : <p className="muted">Listen back before you add it.</p>}
            <div className={styles.row}>
              {kept
                ? <Link className="btn" href={real ? `/f/${family.id}/q/${question!.id}` : `/f/${family.id}`}>{real ? "See the story" : "Back to the stories"}</Link>
                : <button type="button" className="btn" disabled={sent !== undefined} onClick={add}>{failed ? "Try again" : "Add to the family"}</button>}
              {failed && <a className="btn quiet" href={clip} download={`${speaker?.familyName ?? "story"}${ending(audio!.type)}`}>Save to this device</a>}
              {!(kept && family.trial) && <button type="button" className="btn quiet" disabled={sent !== undefined} onClick={again}>Record again</button>}
            </div>
          </section>
        ) : (
          <>
            <fieldset ref={setup} disabled={state !== "idle"} className={styles.setup}>
              <legend>Who is speaking?</legend>
              {early && !speaker && <p role="alert" className={styles.early}>First choose who is speaking.</p>}
              <People people={family.people.filter((p) => !p.deathYear)} value={who} onChange={setWho} />
              <label className={styles.agree}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                Everyone being recorded has agreed to it.
              </label>
              {early && speaker && !agreed && <p role="alert" className={styles.early}>First confirm that everyone has agreed.</p>}
              {real && <p className="muted">Kept privately for your family. Sent to Sarvam AI to be written down.{family.trial && ` Trying it out includes one recording, up to ${minutes} long.`}</p>}
            </fieldset>
            <div className={styles.booth}>
              <button ref={orb} type="button" className={styles.orb} data-live={state === "recording" || undefined} disabled={state === "asking"}
                aria-label={state === "recording" ? "Stop recording" : "Start recording"} onClick={tap}><i /></button>
              <p className={styles.time}>{state === "recording" ? clock(mic.seconds) : state === "asking" ? "Allow the microphone to begin" : "Tap to Record"}</p>
              {state === "recording" && mic.seconds >= limit - 60 && <p role="status">Recording stops at {minutes}.</p>}
              {(problem || mic.problem) && <p role="alert" className={styles.problem}>{problem || `${mic.problem} You can also choose an audio file below.`}</p>}
              {state === "idle" && (
                <label className={styles.file} data-off={!ready || undefined}>
                  Or choose an audio file, like a WhatsApp voice note
                  <input type="file" accept="audio/*" disabled={!ready} onChange={async (e) => { const f = e.target.files?.[0]; if (f) take(f, await lengthOf(f)); }} />
                </label>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
