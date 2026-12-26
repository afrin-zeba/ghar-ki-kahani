"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Family } from "@/lib/types";
import { People } from "./People";
import { useWeek } from "./Week";
import styles from "./Recorder.module.css";

const LIMIT = 20 * 60;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Recorder({ family, questionId, startWith }: { family: Family; questionId?: string; startWith?: string }) {
  const { asked } = useWeek();
  const question = asked.find((q) => q.id === questionId) ?? asked.at(0);
  const [who, setWho] = useState(startWith);
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<"idle" | "asking" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState("");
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
    const recorder = new MediaRecorder(mic, type ? { mimeType: type } : undefined);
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
      setClip(URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })));
      setState("idle");
    };
    setSeconds(0);
    recorder.start(1000);
    setState("recording");
    tick();
  };

  const again = () => { setClip(""); setKept(false); setSeconds(0); };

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
          <p className="muted">{question?.week ?? "Any story"}</p>
          <h1>{question?.title ?? "Tell a story"}</h1>
          {question && <p className={styles.asked}>{question.text}</p>}
          {question && <p className="muted">{question.textEn}</p>}
          {family.joined && <p className={styles.early}>Saving recordings is still being built. You can try it here, but nothing is kept yet.</p>}
        </header>

        {clip ? (
          <section className={styles.result}>
            <h2>{kept ? "That one is a keeper" : `${speaker?.familyName}’s recording`}</h2>
            <audio controls src={clip} aria-label="Your recording" />
            {kept
              ? <p role="status">Preview: the recording stayed on this device and was not uploaded. It disappears when you leave this page.</p>
              : <p className="muted">Listen back before you add it.</p>}
            <div className={styles.row}>
              {kept
                ? <Link className="btn" href={`/f/${family.id}`}>Back to the stories</Link>
                : <button type="button" className="btn" onClick={() => setKept(true)}>Add to the family</button>}
              <button type="button" className="btn quiet" onClick={again}>Record again</button>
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
                  <input type="file" accept="audio/*" disabled={!ready} onChange={(e) => { const f = e.target.files?.[0]; if (f) setClip(URL.createObjectURL(f)); }} />
                </label>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
