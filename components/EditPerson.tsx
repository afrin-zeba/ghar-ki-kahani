"use client";

import { useRef, type FormEvent } from "react";
import { addParent, editPerson, removePerson } from "@/app/actions";
import type { Person } from "@/lib/types";
import styles from "./EditPerson.module.css";
import { useSend } from "./useSend";

export function EditPerson({ familyId, person, joined, parents }: { familyId: string; person: Person; joined: boolean; parents: Person[] }) {
  const box = useRef<HTMLDetailsElement>(null);
  const { busy, error, send } = useSend();
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget), get = (name: string) => String(data.get(name));
    send(() => editPerson(familyId, person.id, { name: get("name"), called: get("called"), born: get("born"), died: get("died") }), () => { box.current!.open = false; });
  };
  const remove = () => { if (confirm(`Remove ${person.familyName} from the tree? This cannot be undone.`)) send(() => removePerson(familyId, person.id)); };
  return (
    <details ref={box} className={styles.edit}>
      <summary className="btn quiet">Edit</summary>
      <form onSubmit={save}>
        <label className="field">Name<input name="name" required pattern=".*\S.*" title="Their name" maxLength={60} defaultValue={person.name} autoComplete="off" /></label>
        <label className="field">Family calls them<input name="called" maxLength={60} defaultValue={person.familyName} placeholder="Their name, if left empty" autoComplete="off" /></label>
        <label className="field">Born in<input name="born" inputMode="numeric" pattern="[0-9]{4}" title="A year, such as 1943" maxLength={4} defaultValue={person.birthYear} placeholder="Year, if known" /></label>
        <label className="field">Passed in<input name="died" inputMode="numeric" pattern="[0-9]{4}" title="A year, such as 2014" maxLength={4} defaultValue={person.deathYear} placeholder="Leave empty if living" /></label>
        <div>
          <button className="btn" disabled={busy}>{busy ? "Saving" : "Save"}</button>
          {!joined && <button type="button" className="btn quiet" disabled={busy} onClick={remove}>Remove</button>}
        </div>
        {parents.map((p) => (
          <div key={p.id}>
            <span>{p.familyName} is also their parent</span>
            <button type="button" className="btn quiet" disabled={busy} aria-label={`Add ${p.familyName} as their parent`} onClick={() => send(() => addParent(familyId, person.id, p.id))}>Add</button>
          </div>
        ))}
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
