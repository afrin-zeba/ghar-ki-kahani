"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While a story is being written down, any open page of the family keeps it moving. */
export function Working({ familyId }: { familyId: string }) {
  const router = useRouter();
  useEffect(() => {
    let gone = false;
    (async () => {
      // About half an hour without news, then it waits for the next visit.
      for (let quiet = 0; quiet < 360 && !gone; quiet++) {
        let step = { changed: false, more: true, again: false };
        try {
          const r = await fetch(`/f/${familyId}/next`, { method: "POST" });
          if (r.status === 401) return;
          if (r.ok) step = await r.json();
        } catch {} // no connection: ask again
        if (gone) return;
        if (step.changed) { quiet = 0; router.refresh(); }
        if (!step.more) return;
        if (!step.again) await new Promise((done) => setTimeout(done, 5000));
      }
    })();
    return () => { gone = true; };
  }, [familyId, router]);
  return null;
}
