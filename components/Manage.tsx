"use client";

import { useState, type FormEvent } from "react";
import { deleteFamily, leaveFamily, removeMember, setLanguage, stopInvites } from "@/app/actions";
import type { Family } from "@/lib/types";
import { Language } from "./Language";
import styles from "./Manage.module.css";
import { useSend } from "./useSend";

/** Who has joined, and the ways out. Whoever joined first looks after the family. */
export function Manage({ family }: { family: Family }) {
  const { busy, error, send } = useSend();
  const [stopped, setStopped] = useState(false);
  const [saved, setSaved] = useState(false);
  const joined = family.joined!.map((id) => family.people.find((p) => p.id === id)!);
  const first = joined[0], mine = first.id === family.meId;
  const ask = (question: string, action: Parameters<typeof send>[0], done?: () => void) => { if (confirm(question)) send(action, done); };

  return (
    <details className={styles.manage}>
      <summary className="btn quiet">Manage family</summary>
      <div className={styles.inside}>
        <h2>Your weekly question</h2>
        <form className={styles.language} onSubmit={(e) => { e.preventDefault(); const chosen = String(new FormData(e.currentTarget).get("language")); setSaved(false); send(() => setLanguage(family.id, chosen), () => setSaved(true)); }}>
          <Language label="Language for your weekly question" key={family.language} defaultValue={family.language} onChange={() => setSaved(false)} />
          <button className="btn quiet" disabled={busy}>Save</button>
        </form>
        <p className="muted" role="status">{saved ? "Saved." : "Only you see this change. Everyone else keeps their own."}</p>
        <h2>Who has joined</h2>
        <ul>
          {joined.map((p) => (
            <li key={p.id}>
              <span>{p.familyName}{p.id === family.meId && " (you)"}{p === first && <small>Joined first, and looks after the family</small>}</span>
              {mine && p !== first && <button type="button" className="btn quiet" disabled={busy} aria-label={`Remove ${p.familyName} from the family`} onClick={() => ask(`Remove ${p.familyName}? They can no longer open anything here, and every invite link stops working. Their stories and messages stay.`, () => removeMember(family.id, p.id))}>Remove</button>}
            </li>
          ))}
        </ul>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <h2>Invite links</h2>
        <p className="muted">Stop them if a link reached the wrong person. You can make a new one at any time.</p>
        <button type="button" className="btn quiet" disabled={busy} onClick={() => ask("Stop every invite link? Anyone who has not used theirs will need a new one.", () => stopInvites(family.id), () => setStopped(true))}>Stop invite links</button>
        {stopped && <p role="status">Every old link has stopped working.</p>}
        <h2>Leave</h2>
        {joined.length > 1 ? (
          <>
            <p className="muted">You will not be able to open anything here. Your stories and messages stay with the family, so delete your own first if you want them gone.{mine && ` ${joined[1].familyName} will look after the family.`}</p>
            <button type="button" className="btn quiet" disabled={busy} onClick={() => ask(`Leave the ${family.name} family? You will need a new invite to come back.`, () => leaveFamily(family.id))}>Leave this family</button>
          </>
        ) : <p className="muted">You are the only one here, so you cannot leave. You can delete the family.</p>}
        {mine && <DeleteFamily family={family} />}
      </div>
    </details>
  );
}

/** Also shown alone when an earlier try stopped halfway. */
export function DeleteFamily({ family, unfinished }: { family: Family; unfinished?: boolean }) {
  const { busy, error, send } = useSend();
  const [typed, setTyped] = useState(unfinished ? family.name : "");
  const same = typed.trim().toLowerCase() === family.name.trim().toLowerCase();
  const go = (e: FormEvent) => { e.preventDefault(); send(() => deleteFamily(family.id, typed)); };
  return (
    <form onSubmit={go} className={styles.gone}>
      <h2>{unfinished ? "Finish deleting" : "Delete the family"}</h2>
      <p>{unfinished ? "Deleting stopped halfway. Nobody else can open this family any more. Finish it to remove what is left." : "This deletes every recording, story, message and person, for everyone. It cannot be undone."}</p>
      <p className="muted">Copies may remain in a backup kept by the person who runs this site. Ask them to delete those too.</p>
      {!unfinished && <label className="field">Type “{family.name}” to confirm<input name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></label>}
      <button className="btn" disabled={busy || !same}>{busy ? "Deleting. Keep this page open" : unfinished ? "Finish deleting" : "Delete everything"}</button>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}
