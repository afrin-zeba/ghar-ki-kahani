"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { addPerson, createFamily, inviteLink, removePerson } from "@/app/actions";
import { alsoAsk, RELATIONS, type Relation } from "@/lib/relations";
import type { Family } from "@/lib/types";
import { SignIn } from "./SignIn";
import { Split } from "./Split";
import styles from "./Start.module.css";
import { useSend } from "./useSend";

export type Step = "email" | "family" | "people" | "invite";
const SCENES = { email: "radio", family: "home", people: "food", invite: "scooter" };
const NUMBER = { email: 1, family: 2, people: 3, invite: 4 };
const LANGUAGES = ["Hindi", "English", "Bengali", "Gujarati", "Kannada", "Malayalam", "Marathi", "Odia", "Punjabi", "Tamil", "Telugu", "Urdu"];

export function Start({ step, family }: { step: Step; family?: Family }) {
  const back = step === "invite" ? `/start?f=${family!.id}` : step === "people" ? `/f/${family!.id}/tree` : "/";
  return (
    <Split print={SCENES[step]}>
      <div className={styles.top}>
        <Link href={back}>← Back</Link>
        <span className="muted">Step {NUMBER[step]} of 4</span>
      </div>
      {step === "email" && <SignIn title="Let’s begin with you" />}
      {step === "family" && <NameFamily />}
      {step === "people" && <AddPeople family={family!} />}
      {step === "invite" && <Invite family={family!} />}
    </Split>
  );
}

function NameFamily() {
  const { busy, error, send } = useSend();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget), get = (name: string) => String(data.get(name));
    send(() => createFamily(get("family"), get("language"), get("me")));
  };
  return (
    <form onSubmit={submit}>
      <h1>Name your family</h1>
      <label className="field">Family name<input name="family" required pattern=".*\S.*" title="Your family name" maxLength={40} /></label>
      <label className="field">Your own name<input name="me" required pattern=".*\S.*" title="Your name" maxLength={60} autoComplete="name" /></label>
      <label className="field">Language for the weekly question<select name="language">{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
      <p className="muted">Everyone can answer in whichever language they like.</p>
      <button className="btn" disabled={busy}>{busy ? "Creating" : "Create family"}</button>
      {error && <p role="alert" className={styles.problem}>{error}</p>}
    </form>
  );
}

function AddPeople({ family }: { family: Family }) {
  const [relation, setRelation] = useState<Relation>("mother");
  const [of, setOf] = useState(family.meId ?? family.people[0].id);
  const [also, setAlso] = useState(true);
  const { busy, error, send } = useSend();
  const named = (id?: string) => family.people.find((p) => p.id === id);
  // Someone may have removed the chosen person meanwhile.
  const chosen = named(of) ?? family.people[0];
  const other = named(alsoAsk(family.relationships, relation, chosen.id));

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    send(() => addPerson(family.id, { name: String(data.get("name")), called: String(data.get("called")), relation, of: chosen.id, also }), () => {
      form.reset();
      setAlso(true);
      form.querySelector("input")!.focus();
    });
  };

  return (
    <>
      <form onSubmit={submit}>
        <h1>Who is in the {family.name} family?</h1>
        <p className="muted">Add everyone, even if they will never sign in: grandparents, babies, those who have passed.</p>
        <div className={styles.pair}>
          <label className="field">Name<input name="name" required pattern=".*\S.*" title="Their name" maxLength={60} autoComplete="off" /></label>
          <label className="field">Family calls them<input name="called" maxLength={60} autoComplete="off" placeholder="Dadi" /></label>
        </div>
        <div className={styles.pair}>
          <label className="field">They are the<select value={relation} onChange={(e) => { setRelation(e.target.value as Relation); setAlso(true); }}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label className="field">of<select value={chosen.id} onChange={(e) => { setOf(e.target.value); setAlso(true); }}>{family.people.map((p) => <option key={p.id} value={p.id}>{p.familyName}{p.id === family.meId ? " (you)" : ""}</option>)}</select></label>
        </div>
        {other && (
          <label className={styles.also}>
            <input type="checkbox" checked={also} onChange={(e) => setAlso(e.target.checked)} />
            {relation === "child" ? `${other.familyName} is also their parent` : `They are ${other.familyName}’s husband or wife`}
          </label>
        )}
        <button className="btn quiet" disabled={busy}>{busy ? "Saving" : "Add person"}</button>
        {error && <p role="alert" className={styles.problem}>{error}</p>}
      </form>
      <ul className={styles.people} aria-live="polite">
        {family.people.map((p) => (
          <li key={p.id}>
            <span>{p.familyName}</span><span className="muted">{p.id === family.meId ? "You" : p.name === p.familyName ? "" : p.name}</span>
            {!family.joined?.includes(p.id) && <button type="button" disabled={busy} aria-label={`Remove ${p.familyName}`} onClick={() => send(async () => ({ error: (await removePerson(family.id, p.id)).error }))}>Remove</button>}
          </li>
        ))}
      </ul>
      <Link className="btn" href={`/start?f=${family.id}&step=invite`}>Continue</Link>
    </>
  );
}

function Invite({ family }: { family: Family }) {
  const [copied, setCopied] = useState("");
  const { busy, error, send } = useSend();
  const copy = () => send(() => inviteLink(family.id), async ({ path }) => {
    const link = location.origin + path;
    try { await navigator.clipboard.writeText(link); setCopied("Link copied. Paste it in your family group. It works for 14 days at most."); }
    catch { setCopied(`Copy this link: ${link}`); }
  });
  return (
    <>
      <h1>Bring everyone in</h1>
      <p>Send this link to your family. They open it, choose who they are, and join.</p>
      <p className="muted">Anyone who has the link can join, so share it only with family.</p>
      <button type="button" className="btn" disabled={busy} onClick={copy}>{busy ? "Making the link" : "Copy invite link"}</button>
      <p role="status" className={styles.copied}>{error || copied}</p>
      <Link className="btn quiet" href={`/f/${family.id}`}>Go to the first question</Link>
    </>
  );
}
