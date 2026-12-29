"use client";

import { useState } from "react";
import { alsoAsk, RELATIONS, type Relation } from "@/lib/relations";
import type { Person, Relationship } from "@/lib/types";
import styles from "./Start.module.css";

/** How someone new fits into the tree: "the mother of Papa", and whom else that ties them to. Fields: relation, of, also. */
export function Related({ people, ties, meId, self }: { people: Person[]; ties: Relationship[]; meId?: string; self?: boolean }) {
  const [relation, setRelation] = useState<Relation>("mother");
  const [of, setOf] = useState(meId ?? people[0].id);
  const named = (id: string) => people.find((p) => p.id === id);
  // Someone may have removed the chosen person meanwhile.
  const chosen = named(of) ?? people[0];
  const asks = alsoAsk(ties, relation, chosen.id).filter((a) => named(a.person));
  const which = relation === "child" && asks.length > 1;
  const words = { parent: (n: string) => `${n} is also ${self ? "my" : "their"} parent`, partner: (n: string) => `${self ? "I am" : "They are"} ${n}’s husband or wife`, child: (n: string) => `${self ? "I am also" : "Also"} ${n}’s parent` };
  return (
    <>
      <div className={styles.pair}>
        <label className="field">{self ? "I am the" : "They are the"}<select name="relation" value={relation} onChange={(e) => setRelation(e.target.value as Relation)}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="field">of<select name="of" value={chosen.id} onChange={(e) => setOf(e.target.value)}>{people.map((p) => <option key={p.id} value={p.id}>{p.familyName}{p.id === meId ? " (you)" : ""}</option>)}</select></label>
      </div>
      {which ? (
        <label className="field" key={`${chosen.id} ${people.length}`}>{self ? "My" : "Their"} other parent
          <select name="also" required defaultValue=""><option value="" disabled>Choose one</option>{asks.map((a) => <option key={a.person} value={a.person}>{named(a.person)!.familyName}</option>)}<option value="none">Neither of them</option></select>
        </label>
      ) : asks.map((a) => (
        <label className={styles.also} key={`${relation} ${chosen.id} ${a.person} ${people.length}`}>
          <input type="checkbox" name="also" value={a.person} defaultChecked />
          {words[a.as](named(a.person)!.familyName)}
        </label>
      ))}
    </>
  );
}

/** What Related's fields say. */
export const relatedIn = (data: FormData) => ({ relation: String(data.get("relation")), of: String(data.get("of")), also: data.getAll("also").map(String) });
