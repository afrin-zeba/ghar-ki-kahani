"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { askToJoin } from "@/app/actions";
import type { Person, Relationship } from "@/lib/types";
import { Language } from "./Language";
import { People } from "./People";
import { Related, relatedIn } from "./Related";
import styles from "./Start.module.css";
import { Tree } from "./Tree";
import { useSend } from "./useSend";

type Props = { token: string; family: string; from: string; language: string; people: Person[]; free: string[]; ties: Relationship[]; asked?: string; guest?: boolean };

/** Choose who you are, or add yourself, and ask. Then wait for a yes. */
export function Join({ token, family, from, language, people, free, ties, asked, guest }: Props) {
  const [who, setWho] = useState<string>();
  const [changing, setChanging] = useState(false);
  const { busy, error, send } = useSend();
  const added = who === "new";
  const person = people.find((p) => p.id === who && free.includes(p.id));
  if (asked && !changing) return <Waiting family={family} asked={asked} change={() => setChanging(true)} />;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget), get = (name: string) => String(data.get(name));
    send(() => askToJoin(token, person?.id ?? { name: get("name"), called: get("called"), ...relatedIn(data) }, get("language")), () => setChanging(false));
  };
  return (
    <form onSubmit={submit}>
      <div>
        <p className="muted">{from} invited you</p>
        <h1>Join the {family} family</h1>
      </div>
      <div className={styles.tree}><Tree family={{ id: "", people, relationships: ties, stories: [] }} still /></div>
      <fieldset>
        <legend style={{ marginBottom: 18 }}>Which one are you?</legend>
        <People people={people.filter((p) => free.includes(p.id))} value={who} onChange={setWho} />
        <label className={styles.also} style={{ marginTop: 16 }}><input type="radio" name="person" checked={added} onChange={() => setWho("new")} />I am not here yet</label>
      </fieldset>
      {added && (
        <>
          <div className={styles.pair}>
            <label className="field">Your name<input name="name" required pattern=".*\S.*" title="Your name" maxLength={60} autoComplete="name" /></label>
            <label className="field">Family calls you<input name="called" maxLength={60} autoComplete="off" placeholder="Dadi" /></label>
          </div>
          <Related people={people} ties={ties} self />
        </>
      )}
      <Language label="Language for your weekly question" defaultValue={language} />
      {!guest && <p className="muted">Your family will see your email address, so they know it is you.</p>}
      <button className="btn" disabled={!(person || added) || busy}>{busy ? "Asking" : person ? `Ask to join as ${person.familyName}` : added ? "Ask to join" : "Choose who you are"}</button>
      {error && <p role="alert" className={styles.problem}>{error}</p>}
    </form>
  );
}

function Waiting({ family, asked, change }: { family: string; asked: string; change: () => void }) {
  const router = useRouter();
  // Coming back from the family group looks again. Once approved, the page opens the family.
  useEffect(() => {
    const look = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [router]);
  return (
    <>
      <p className="muted">You asked to join the {family} family as {asked}</p>
      <h1>Waiting for a yes</h1>
      <p role="status">Your family needs to say yes. Tell them in your family group: they can approve you at the top of the Family page.</p>
      <button type="button" className="btn" onClick={() => router.refresh()}>Check again</button>
      <button type="button" className="btn quiet" onClick={change}>Change my answer</button>
    </>
  );
}
