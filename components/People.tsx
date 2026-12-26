import type { Person } from "@/lib/types";
import { Disc } from "./Disc";
import styles from "./People.module.css";

/** Pick one person by their record. */
export function People({ people, value, onChange }: { people: Person[]; value?: string; onChange: (id: string) => void }) {
  return (
    <div className={styles.people}>
      {people.map((p) => (
        <label key={p.id}>
          <input type="radio" name="person" required checked={value === p.id} onChange={() => onChange(p.id)} />
          <Disc person={p} size={68} />
          <span>{p.familyName}</span>
        </label>
      ))}
    </div>
  );
}
