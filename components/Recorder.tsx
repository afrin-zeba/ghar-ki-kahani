"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startStory } from "@/app/actions";
import type { Family } from "@/lib/types";
import { Asked } from "./Asked";
import { People } from "./People";
import { useWeek } from "./Week";
import styles from "./Recorder.module.css";

const LIMIT = 20 * 60, LARGEST = 25 * 1024 * 1024;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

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

/** Straight to private storage: a recording is too large to pass through the website. */
const upload = (url: string, audio: Blob, progress: (percent: number) => void, expired: () => void) => new Promise<void>((done, fail) => {
  const x = new XMLHttpRequest();
  x.open("PUT", url);
  // Some phones give a voice note no type. The storage takes audio only.
  x.setRequestHeader("content-type", audio.type.startsWith("audio/") ? audio.type.split(";")[0] : "audio/ogg");
  x.setRequestHeader("cache-control", "max-age=0"); // so a deleted recording is not served from a cache
  x.upload.onprogress = (e) => progress(Math.round((e.loaded / e.total) * 100));
  x.onload = () => {
    if (x.status < 300 || /Duplicate|already exists/.test(x.responseText)) return done(); // it had arrived the first time
    expired();
    fail(new Error(String(x.status)));
  };
  x.onerror = () => fail(new Error("offline"));
  x.send(audio);
});

export function Recorder({ family, questionId, startWith }: { family: Family; questionId?: string; startWith?: string }) {
  const { asked, unasked } = useWeek(family);
  // Chosen once: a swap while someone records must not change what they are answering.
  const [question] = useState(() => [...asked, ...unasked].find((q) => q.id === questionId) ?? asked.at(0));
  const [who, setWho] = useState(startWith);
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<"idle" | "asking" | "recording">("idle");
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
  const finish = useRef(() => {});
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; finish.current(); };
  }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip); }, [clip]);

  const real = !!family.joined;
  const unsaved = real && !kept && (!!clip || state === "recording");
  useEffect(() => {
    if (!unsaved) return;
    const close = (e: BeforeUnloadEvent) => e.preventDefault();
    const follow = (e: MouseEvent) => {
      const link = (e.target as Element).closest("a[href]");
      if (link && !link.hasAttribute("download") && !confirm("Leave without saving this recording? It will be lost.")) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener("beforeunload", close);
    document.addEventListener("click", follow, true);
    return () => { removeEventListener("beforeunload", close); document.removeEventListener("click", follow, true); };
  }, [unsaved]);

  const take = (blob: Blob, length?: number) => {
    setProblem("");
    if (real && blob.size > LARGEST) return setProblem("This file is larger than 25 MB. Choose a shorter recording.");
    if (real && length && length > LIMIT + 30) return setProblem("This recording is longer than 20 minutes. Choose a shorter one.");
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

  const record = async () => {
    setProblem("");
    setState("asking");
    let mic: MediaStream;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const name = (e as Error).name;
      setState("idle");
      setProblem(name === "NotAllowedError" ? "The microphone is blocked. Allow it in your browser’s site settings, then try again. You can also choose an audio file below."
        : name === "NotFoundError" ? "No microphone was found. Connect one, or choose an audio file below."
        : "The microphone could not start. Close other apps that use it and try again, or choose an audio file below.");
      return;
    }
    if (gone.current) return mic.getTracks().forEach((t) => t.stop());

    const type = ["audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(mic, type ? { mimeType: type, audioBitsPerSecond: 32_000 } : undefined);
    const parts: Blob[] = [];
    const context = new AudioContext();
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    context.createMediaStreamSource(mic).connect(meter);
    const wave = new Float32Array(meter.fftSize);
    const began = performance.now();
    let level = 0, frame = 0;
    const tick = () => {
      meter.getFloatTimeDomainData(wave);
      const loud = Math.min(1, Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) * 7);
      level += (loud - level) * (loud > level ? 0.35 : 0.08);
      orb.current?.style.setProperty("--level", level.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    // A timer, not the animation frame, so the limit also holds in a background tab.
    const timer = setInterval(() => {
      const s = Math.floor((performance.now() - began) / 1000);
      setSeconds(s);
      if (s >= LIMIT) finish.current();
    }, 250);
    finish.current = () => { if (recorder.state !== "inactive") recorder.stop(); };
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      mic.getTracks().forEach((t) => t.stop());
      context.close();
      orb.current?.style.removeProperty("--level");
      if (gone.current) return;
      take(new Blob(parts, { type: recorder.mimeType }), (performance.now() - began) / 1000);
      setState("idle");
    };
    setSeconds(0);
    recorder.start(1000);
    setState("recording");
    tick();
  };

  const again = () => {
    if (unsaved && !confirm("Record again? This recording will be lost.")) return;
    place.current = undefined; setFailed(""); setClip(""); setKept(false); setSeconds(0);
  };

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
          {question && <Asked question={question} className={styles.asked} />}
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
              <button type="button" className="btn quiet" disabled={sent !== undefined} onClick={again}>Record again</button>
            </div>
          </section>
        ) : (
          <>
            <fieldset disabled={state !== "idle"} className={styles.setup}>
              <legend>Who is speaking?</legend>
              <People people={family.people.filter((p) => !p.deathYear)} value={who} onChange={setWho} />
              <label className={styles.agree}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                Everyone being recorded has agreed to it.
              </label>
              {real && <p className="muted">Kept privately for your family. Sent to Sarvam AI to be written down.</p>}
            </fieldset>
            <div className={styles.booth}>
              <button ref={orb} type="button" className={styles.orb} data-live={state === "recording" || undefined} disabled={!ready || state === "asking"}
                aria-label={state === "recording" ? "Stop recording" : "Start recording"} onClick={() => (state === "recording" ? finish.current() : record())}><i /></button>
              <p className={styles.time}>{state === "recording" ? clock(seconds) : state === "asking" ? "Allow the microphone to begin" : ready ? `Tap when ${speaker.familyName} is ready` : !speaker ? "Choose who is speaking" : "Confirm that everyone has agreed"}</p>
              {state === "recording" && seconds >= LIMIT - 60 && <p role="status">Recording stops at 20 minutes.</p>}
              {problem && <p role="alert" className={styles.problem}>{problem}</p>}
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
