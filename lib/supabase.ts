import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
export const signInWorks = !!(url && key);

/** The database as the signed-in person sees it. Make a new one for every request. `kept`: their cookies, for work that goes on after they signed out. */
export async function supabase(kept?: { name: string; value: string }[]) {
  const jar = await cookies();
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => kept ?? jar.getAll(),
      setAll: (all) => {
        // Pages may not write cookies; proxy.ts has already refreshed them there.
        try { for (const { name, value, options } of all) jar.set(name, value, options); } catch {}
      },
    },
  });
}

const claims = cache(async () => (signInWorks ? (await (await supabase()).auth.getClaims()).data?.claims : undefined));
/** The signed-in person's account id, from a verified token. */
export const getUser = async (): Promise<string | undefined> => (await claims())?.sub;
/** Someone trying it out, with an account but no email. */
export const isGuest = async (): Promise<boolean> => !!(await claims())?.is_anonymous;
