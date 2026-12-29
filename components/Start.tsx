"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { addPerson, createFamily, inviteLink, removeMember, removePerson } from "@/app/actions";
import type { Family } from "@/lib/types";
import { Language } from "./Language";
import { Related, relatedIn } from "./Related";
import { SignIn } from "./SignIn";
import { Split } from "./Split";
import styles from "./Start.module.css";
import { TryOut } from "./TryOut";
import { useSend } from "./useSend";

export type Step = "email" | "family" | "people" | "invite";
const SCENES = { email: "radio", family: "home", people: "food", invite: "scooter" };
const NUMBER = { email: 1, family: 2, people: 3, invite: 4 };

export function Start({ step, family }: { step: Step; family?: Family }) {
  const back = step === "invite" ? `/start?f=${family!.id}` : step === "people" ? `/f/${family!.id}/tree` : "/";
  return (
    <Split print={SCENES[step]}>
      <div className={styles.top}>
        <Link href={back}>← Back</Link>
        <span className="muted">Step {NUMBER[step]} of 4</span>
      </div>
      {step === "email" && <><SignIn title="Let’s begin with you" /><TryOut /></>}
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
      <Language label="Language for the weekly question" />
      <p className="muted">Everyone can answer in whichever language they like.</p>
      <button className="btn" disabled={busy}>{busy ? "Creating" : "Create family"}</button>
      {error && <p role="alert" className={styles.problem}>{error}</p>}
    </form>
  );
}

function AddPeople({ family }: { family: Family }) {
  const { busy, error, send } = useSend();
  const leads = family.joined![0] === family.meId;
  const remove = ({ id, familyName }: Family["people"][number], joined: boolean) => {
    if (joined && !confirm(`Remove ${familyName}? They can no longer open anything here, and every invite link stops working. If they told a story or wrote in the chat, they stay in the tree.`)) return;
    send(async () => {
      const out = joined ? await removeMember(family.id, id) : {};
      return { error: out.error ?? (await removePerson(family.id, id)).error };
    });
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    send(() => addPerson(family.id, { name: String(data.get("name")), called: String(data.get("called")), ...relatedIn(data) }), () => {
      const typed = form.querySelectorAll<HTMLInputElement>("[name=name], [name=called]");
      for (const field of typed) field.value = "";
      typed[0].focus();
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
        <Related people={family.people} ties={family.relationships} meId={family.meId} />
        <button className="btn quiet" disabled={busy}>{busy ? "Saving" : "Add person"}</button>
        {error && <p role="alert" className={styles.problem}>{error}</p>}
      </form>
      <ul className={styles.people} aria-live="polite">
        {family.people.map((p) => {
          const joined = family.joined!.includes(p.id);
          return <li key={p.id}>
            <span>{p.familyName}</span><span className="muted">{p.id === family.meId ? "You" : p.name === p.familyName ? "" : p.name}</span>
            {p.id !== family.meId && (joined && !leads ? <span className="muted">Joined</span>
              : <button type="button" disabled={busy} aria-label={`Remove ${p.familyName}`} onClick={() => remove(p, joined)}>Remove</button>)}
          </li>;
        })}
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
      <p>Send this link to your family. They open it, choose who they are or add themselves, and ask to join.</p>
      <p className="muted">Anyone who has the link can see the names in your tree and ask to join. Someone in the family must approve them. People who join can read the whole chat, from the start.</p>
      <button type="button" className="btn" disabled={busy} onClick={copy}>{busy ? "Making the link" : "Copy invite link"}</button>
      <p role="status" className={styles.copied}>{error || copied}</p>
      <Link className="btn quiet" href={`/f/${family.id}`}>Go to the first question</Link>
    </>
  );
}
