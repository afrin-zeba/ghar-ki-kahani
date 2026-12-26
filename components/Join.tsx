"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { canJoin } from "@/lib/people";
import type { Family } from "@/lib/types";
import { People } from "./People";
import { Split } from "./Split";

export function Join({ family }: { family: Family }) {
  const router = useRouter();
  const [who, setWho] = useState<string>();
  const person = family.people.find((p) => p.id === who);
  const adults = family.people.filter(canJoin);
  return (
    <Split print="friend">
      <form onSubmit={(e) => { e.preventDefault(); router.push(`/f/${family.id}`); }}>
        <div>
          <p className="muted">Neha invited you</p>
          <h1>Join the {family.name} family</h1>
        </div>
        <fieldset>
          <legend style={{ marginBottom: 18 }}>Which one are you?</legend>
          <People people={adults} value={who} onChange={setWho} />
        </fieldset>
        <button className="btn" disabled={!person}>{person ? `Join as ${person.familyName}` : "Choose who you are"}</button>
        <p className="muted">Preview: nothing is saved. This opens a sample family.</p>
      </form>
    </Split>
  );
}
