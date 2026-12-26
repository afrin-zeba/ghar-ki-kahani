"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Split } from "./Split";
import styles from "./Start.module.css";

const STEPS = ["email", "code", "family", "people", "invite"] as const;
const SCENES = { email: "radio", code: "radio", family: "home", people: "food", invite: "scooter" };
const LANGUAGES = ["Hindi", "English", "Bengali", "Gujarati", "Kannada", "Malayalam", "Marathi", "Odia", "Punjabi", "Tamil", "Telugu", "Urdu"];
const RELATIONS = ["Me", "Mother", "Father", "Grandmother", "Grandfather", "Husband or wife", "Brother or sister", "Child", "Someone else"];

export function Start({ from }: { from?: string }) {
  const [step, setStep] = useState(Math.max(0, STEPS.indexOf(from as (typeof STEPS)[number])));
  const [email, setEmail] = useState("");
  const [family, setFamily] = useState("");
  const [people, setPeople] = useState<{ name: string; relation: string }[]>([]);
  const [copied, setCopied] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [step]);

  const next = (e: FormEvent) => { e.preventDefault(); setStep(step + 1); };
  const title = (text: string) => <h1 ref={heading} tabIndex={-1} className={styles.title}>{text}</h1>;

  const addPerson = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    const name = String(data.get("name")).trim();
    if (!name) return;
    setPeople([...people, { name, relation: String(data.get("relation")) }]);
    form.reset();
    form.querySelector("input")!.focus();
  };
  const copy = async () => {
    const link = `${location.origin}/join/sample`;
    try { await navigator.clipboard.writeText(link); setCopied("Link copied. Paste it in your family group."); }
    catch { setCopied(`Copy this link: ${link}`); }
  };

  return (
    <Split print={SCENES[STEPS[step]]}>
      <div className={styles.top}>
        {step ? <button type="button" onClick={() => setStep(step - 1)}>← Back</button> : <Link href="/">← Back</Link>}
        <span className="muted">Step {step + 1} of {STEPS.length}</span>
      </div>

      {STEPS[step] === "email" && (
        <form onSubmit={next}>
          {title("Let’s begin with you")}
          <label className="field">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <p className="muted">We will send a 6-digit code. No password to remember.</p>
          <button className="btn">Send code</button>
        </form>
      )}
      {STEPS[step] === "code" && (
        <form onSubmit={next}>
          {title("Check your email")}
          <label className="field">6-digit code{email && ` sent to ${email}`}<input className={styles.code} required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} title="Six numbers" /></label>
          <p className="muted">This is a preview, so no email was sent. Any six numbers work.</p>
          <button className="btn">Continue</button>
        </form>
      )}
      {STEPS[step] === "family" && (
        <form onSubmit={next}>
          {title("Name your family")}
          <label className="field">Family name<input required pattern=".*\S.*" title="Your family name" maxLength={40} value={family} onChange={(e) => setFamily(e.target.value)} placeholder="Saxena" /></label>
          <label className="field">Language for the weekly question<select>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
          <p className="muted">Everyone can answer in whichever language they like.</p>
          <button className="btn">Create family</button>
        </form>
      )}
      {STEPS[step] === "people" && (
        <>
          <form onSubmit={addPerson}>
            {title(family ? `Who is in the ${family.trim()} family?` : "Who is in your family?")}
            <p className="muted">Add everyone, even if they will never sign in: grandparents, babies, those who have passed.</p>
            <div className={styles.pair}>
              <label className="field">Name<input name="name" required maxLength={60} /></label>
              <label className="field">They are my<select name="relation">{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
            </div>
            <button className="btn quiet">Add person</button>
          </form>
          <ul className={styles.people} aria-live="polite">
            {people.map((p, i) => (
              <li key={i}>
                <span>{p.name}</span><span className="muted">{p.relation}</span>
                <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPeople(people.filter((_, j) => j !== i))}>Remove</button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn" disabled={!people.length} onClick={() => setStep(step + 1)}>{people.length ? "Continue" : "Add at least one person"}</button>
        </>
      )}
      {STEPS[step] === "invite" && (
        <>
          {title("Bring everyone in")}
          <p>Send this link to your family. They open it, choose who they are, and join.</p>
          <button type="button" className="btn" onClick={copy}>Copy invite link</button>
          <p role="status" className={styles.copied}>{copied}</p>
          <Link className="btn quiet" href="/f/saxena">Go to the first question</Link>
        </>
      )}
      <p className={`${styles.note} muted`}>Preview: nothing you type here is saved or sent. The next screens show a sample family.</p>
    </Split>
  );
}
