"use client";

import { answerRequest } from "@/app/actions";
import type { Family } from "@/lib/types";
import styles from "./Asking.module.css";
import { useSend } from "./useSend";

/** Those who opened an invite link and wait for a yes. */
export function Asking({ family }: { family: Family }) {
  const { busy, error, send } = useSend();
  const answer = (account: string, yes: boolean, question: string) => { if (confirm(question)) send(() => answerRequest(family.id, account, yes)); };
  return (
    <section className={styles.asking} aria-label="Waiting to join">
      {family.asking!.map((a) => (
        <div key={a.account} className={styles.one}>
          <div>
            <h2>{a.called} wants to join{a.relation && `, as the ${a.relation} of ${family.people.find((p) => p.id === a.of)?.familyName}`}</h2>
            <p>{a.email}</p>
            <p className="muted">Asked on {new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.{a.relation && " Approving also adds them to the tree."}</p>
          </div>
          <div className={styles.ways}>
            <button type="button" className="btn" disabled={busy} aria-label={`Approve ${a.called}`} onClick={() => answer(a.account, true, `Let ${a.called} (${a.email}) in? They can open every story and read the whole chat, from the start.`)}>Approve</button>
            <button type="button" className="btn quiet" disabled={busy} aria-label={`Reject ${a.called}`} onClick={() => answer(a.account, false, `Are you sure? ${a.called} (${a.email}) cannot ask again with the same link. To undo this, stop the invite links and send a new one.`)}>Reject</button>
          </div>
        </div>
      ))}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}
