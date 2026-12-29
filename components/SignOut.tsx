"use client";

import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import { signOut } from "@/app/actions";
import styles from "./SignOut.module.css";

function Leave({ guest }: { guest: boolean }) {
  const { pending } = useFormStatus();
  return <button data-leave disabled={pending}>{pending ? (guest ? "Leaving…" : "Signing out…") : guest ? "Leave" : "Sign out"}</button>;
}

/** In the corner of every page. Chat opens at its newest message, so there it stays in view with the heading. */
export function SignOut({ guest }: { guest: boolean }) {
  const chat = usePathname().endsWith("/chat");
  return (
    <form action={signOut} className={styles.out} data-stay={chat || undefined}
      onSubmit={(e) => { if (!confirm(guest ? "Leave the try-out? Everything you made here will be deleted." : "Sign out on this device? To come back you will need a new code by email.")) e.preventDefault(); }}>
      <Leave guest={guest} />
    </form>
  );
}
