import { unstable_rethrow, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Result } from "@/app/actions";

/** Runs a server action, keeping what was typed if it fails. */
export function useSend() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const send = <T extends Result>(action: () => Promise<T>, done?: (result: T) => void) => start(async () => {
    setError("");
    let result: T;
    try { result = await action(); }
    catch (e) { unstable_rethrow(e); return setError("No connection. Check your internet and try again."); }
    if (result.error) return setError(result.error);
    done?.(result);
    if (result.go) router.push(result.go);
  });
  return { busy, error, send };
}
