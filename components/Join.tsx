"use client";

import { useState } from "react";
import { joinFamily } from "@/app/actions";
import type { Person } from "@/lib/types";
import { Language } from "./Language";
import { People } from "./People";
import styles from "./Start.module.css";
import { useSend } from "./useSend";

export function Join({ token, family, from, language, people }: { token: string; family: string; from: string; language: string; people: Person[] }) {
  const [who, setWho] = useState<string>();
  const { busy, error, send } = useSend();
  const person = people.find((p) => p.id === who);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const chosen = String(new FormData(e.currentTarget).get("language")); if (person) send(() => joinFamily(token, person.id, chosen)); }}>
      <div>
        <p className="muted">{from} invited you</p>
        <h1>Join the {family} family</h1>
      </div>
      {people.length > 0 && (
        <>
          <fieldset>
            <legend style={{ marginBottom: 18 }}>Which one are you?</legend>
            <People people={people} value={who} onChange={setWho} />
          </fieldset>
          <Language label="Language for your weekly question" defaultValue={language} />
          <button className="btn" disabled={!person || busy}>{busy ? "Joining" : person ? `Join as ${person.familyName}` : "Choose who you are"}</button>
        </>
      )}
      {error && <p role="alert" className={styles.problem}>{error}</p>}
      <p className="muted">Not here? Ask {from} to add you to the tree, then open this link again.</p>
    </form>
  );
}
