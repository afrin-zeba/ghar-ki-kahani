"use server";

import { revalidatePath } from "next/cache";
import { getFamily } from "@/lib/family";
import { linksFor, RELATIONS, type Relation } from "@/lib/relations";
import { getUser, signInWorks, supabase } from "@/lib/supabase";

export type Result = { error?: string; go?: string };

const SIGN_IN = { error: "You have been signed out. Open the start page to sign in again." };
const WENT_WRONG = { error: "That did not work. Check your connection and try again." };
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const year = (value: unknown) => { const n = Number(value); return value && Number.isInteger(n) ? n : null; };

/** The database checks every rule itself. These only turn its refusals into words. */
const REFUSED: Record<string, string> = {
  not_allowed: "This account cannot do that.",
  full: "A family can have up to 100 people.",
  expired: "This invite has expired. Ask your family for a new link.",
  taken: "Someone has already joined as that person. Choose another, or ask your family.",
};
const refusal = (e: { message: string }): Result => {
  if (REFUSED[e.message]) return { error: REFUSED[e.message] };
  console.error("database:", e.message);
  return WENT_WRONG;
};

export async function sendCode(email: string): Promise<Result> {
  if (!signInWorks) return { error: "Sign-in is not available right now." };
  const { error } = await (await supabase()).auth.signInWithOtp({ email: text(email, 254).toLowerCase() });
  if (!error) return {};
  if (error.code === "over_email_send_rate_limit") return { error: "A code was sent a moment ago. Wait a minute, then ask for a new one." };
  if (error.code === "over_request_rate_limit") return { error: "Too many tries. Wait a few minutes, then try again." };
  if (error.code === "email_address_invalid" || error.code === "validation_failed") return { error: "That email does not look right. Check it and try again." };
  console.error("sign-in email:", error.code, error.message);
  return { error: "The code could not be sent. Try again in a few minutes." };
}

export async function checkCode(email: string, code: string): Promise<Result> {
  if (!signInWorks) return { error: "Sign-in is not available right now." };
  const { error } = await (await supabase()).auth.verifyOtp({ email: text(email, 254).toLowerCase(), token: text(code, 10), type: "email" });
  if (!error) return {};
  if (error.code === "otp_expired") return { error: "That code is wrong or too old. Check the newest email, or send a new code." };
  if (error.status === 429) return { error: "Too many tries. Wait a few minutes, then try again." };
  console.error("sign-in code:", error.code, error.message);
  return WENT_WRONG;
}

export async function signOut(): Promise<void> {
  // This device only; their phone stays signed in.
  if (signInWorks) await (await supabase()).auth.signOut({ scope: "local" });
}

export async function createFamily(name: string, language: string, me: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  if (!text(name, 40) || !text(me, 60)) return { error: "Fill in both names." };
  const { data, error } = await (await supabase()).rpc("create_family", { family_name: text(name, 40), family_language: text(language, 20), my_name: text(me, 60) });
  if (error?.message === "not_allowed") return { error: "This email cannot start a family yet, because we are trying the app with a few families first. If your family has an invite link, open that instead." };
  return error ? refusal(error) : { go: `/start?f=${data}` };
}

export async function addPerson(familyId: string, person: { name: string; called: string; relation: string; of: string; also: boolean }): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const family = await getFamily(familyId);
  const name = text(person.name, 60);
  if (!name || !RELATIONS.includes(person.relation as Relation) || !family.people.some((p) => p.id === person.of)) return { error: "Fill in their name and how they are related." };
  const links = linksFor(family.relationships, person.relation as Relation, person.of, person.also === true);
  if (typeof links === "string") return { error: links };
  const { error } = await (await supabase()).rpc("add_person", { family: familyId, person_name: name, called: text(person.called, 60) || name, links });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function editPerson(familyId: string, id: string, person: { name: string; called: string; born: string; died: string }): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const name = text(person.name, 60), called = text(person.called, 60), birth_year = year(person.born), death_year = year(person.died);
  const now = new Date().getFullYear();
  if (!name || !called) return { error: "Fill in both names." };
  if ([birth_year, death_year].some((y) => y !== null && (y < 1800 || y > now))) return { error: `Years must be between 1800 and ${now}.` };
  if (birth_year && death_year && death_year < birth_year) return { error: "The year they passed is before the year they were born." };
  const { data, error } = await (await supabase()).from("people").update({ name, family_name: called, birth_year, death_year }).eq("family_id", familyId).eq("id", id).select("id");
  if (error) return refusal(error);
  if (!data.length) return { error: "They are no longer in the tree." };
  revalidatePath("/", "layout");
  return {};
}

export async function removePerson(familyId: string, id: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).from("people").delete().eq("family_id", familyId).eq("id", id);
  if (error?.code === "23503") return { error: "They have joined the family, so they cannot be removed." };
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return { go: `/f/${familyId}/tree` };
}

export async function inviteLink(familyId: string): Promise<Result & { path?: string }> {
  if (!(await getUser())) return SIGN_IN;
  const { data, error } = await (await supabase()).rpc("invite_link", { family: familyId });
  return error ? refusal(error) : { path: `/join/${data}` };
}

export async function joinFamily(token: string, person: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { data, error } = await (await supabase()).rpc("accept_invite", { link: token, person });
  return error ? refusal(error) : { go: `/f/${data}` };
}
