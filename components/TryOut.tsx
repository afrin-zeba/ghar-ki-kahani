"use client";

import { joinAsGuest, tryOut } from "@/app/actions";
import styles from "./TryOut.module.css";
import { useSend } from "./useSend";

/** The way in without an email: a sample family of one's own, or the one behind an invite link. */
export function TryOut({ join }: { join?: boolean }) {
  const { busy, error, send } = useSend();
  return (
    <div className={styles.try}>
      <button type="button" className="btn quiet" disabled={busy} onClick={() => send<{ error?: string; go?: string }>(join ? joinAsGuest : tryOut)}>{busy ? "Getting it ready" : join ? "Join without an email" : "Try it without signing in"}</button>
      <p className="muted">{join ? "This is a try-out family. It is deleted after a day." : "A sample family of your own for a day, with a little of every feature. Only someone you invite can see it."}</p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
