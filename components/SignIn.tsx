"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkCode, sendCode } from "@/app/actions";
import styles from "./Start.module.css";
import { useSend } from "./useSend";

/** Email, then the code from it. The page around it decides what comes next. */
export function SignIn({ title, lead }: { title: string; lead?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const { busy, error, send } = useSend();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (sent) heading.current?.focus(); }, [sent]);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const ask = () => send(() => sendCode(email), () => { setSent(true); setWait(60); });

  if (!sent) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <div>{lead && <p className="muted">{lead}</p>}<h1>{title}</h1></div>
        <label className="field">Email<input type="email" required autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <p className="muted">We will send you a code. No password to remember.</p>
        <button className="btn" disabled={busy}>{busy ? "Sending" : "Send code"}</button>
        {error && <p role="alert" className={styles.problem}>{error}</p>}
      </form>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); const code = String(new FormData(e.currentTarget).get("code")); send(() => checkCode(email, code), () => router.refresh()); }}>
      <h1 ref={heading} tabIndex={-1} className={styles.title}>Check your email</h1>
      <label className="field">Code sent to {email}<input name="code" className={styles.code} required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} title="The numbers from the email" /></label>
      <p className="muted">It can take a minute. Look in spam too.</p>
      <button className="btn" disabled={busy}>{busy ? "Checking" : "Continue"}</button>
      {error && <p role="alert" className={styles.problem}>{error}</p>}
      <div className={styles.again}>
        <button type="button" disabled={busy || wait > 0} onClick={ask}>{wait ? `Send a new code in ${wait}s` : "Send a new code"}</button>
        <button type="button" onClick={() => setSent(false)}>Change email</button>
      </div>
    </form>
  );
}
