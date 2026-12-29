"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getFamily } from "@/lib/family";
import { asSearch, embed, translate } from "@/lib/sarvam";
import { best, names, toPassage, wordsOf, type Passage, type Row } from "@/lib/search";
import { LANGUAGES, questions } from "@/lib/questions";
import { linksFor, RELATIONS, type Relation } from "@/lib/relations";
import { REFUSED, refusal, SIGN_IN, text, WENT_WRONG } from "@/lib/refusal";
import { getUser, isGuest, signInWorks, supabase } from "@/lib/supabase";
import { sample } from "@/lib/tryout";

export type Result = { error?: string; go?: string };

const NOT_ALL_GONE = "Not everything is deleted yet. Press the button again to finish.";
const year = (value: unknown) => { const n = Number(value); return value && Number.isInteger(n) ? n : null; };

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

/** An account without an email. Counted first, because Supabase only limits them by the hour. */
async function letIn(db: Awaited<ReturnType<typeof supabase>>): Promise<Result> {
  const place = await db.rpc("let_guest_in");
  if (place.error) return refusal(place.error);
  const { error } = await db.auth.signInAnonymously();
  if (!error) return {};
  console.error("guest:", error.code, error.message);
  return { error: "Trying it out is not available right now. You can still look around the sample family." };
}

/** A family of their own for a day, with the sample in it. */
export async function tryOut(): Promise<Result> {
  if (!signInWorks) return { error: "Trying it out is not available right now." };
  const guest = await isGuest();
  if (!guest && (await getUser())) return { go: "/start" };
  const db = await supabase(), begin = () => db.rpc("start_trial", { sample });
  let made = guest ? await begin() : undefined;
  if (!made || made.error?.message === "not_allowed") { // new, or back after their account was cleared away
    if (guest) await db.auth.signOut({ scope: "local" });
    const inside = await letIn(db);
    if (inside.error) return inside;
    made = await begin();
  }
  const { data, error } = made;
  if (error) return refusal(error);
  after(() => clearTrials(db));
  revalidatePath("/", "layout");
  redirect(`/f/${data}`); // the family comes with this answer, instead of the welcome page again and then another trip
}

/** Someone with an invite to a try-out family. */
export async function joinAsGuest(): Promise<Result> {
  if (!signInWorks || (await getUser())) return SIGN_IN;
  const inside = await letIn(await supabase());
  if (!inside.error) revalidatePath("/", "layout");
  return inside;
}

/** Deletes the try-outs whose day is over. What does not go now goes with the next guest. */
async function clearTrials(db: Awaited<ReturnType<typeof supabase>>) {
  for (let round = 0; round < 5; round++) {
    const { data, error } = await db.rpc("clear_trials");
    if (error) return console.error("clearing try-outs:", error.message);
    if (!data.length) return;
    if (!(await removeAudio(db, data))) return;
  }
}

async function removeAudio(db: Awaited<ReturnType<typeof supabase>>, left: { bucket: string; name: string }[]): Promise<boolean> {
  for (const bucket of ["stories", "notes"]) {
    const names = left.filter((f) => f.bucket === bucket).map((f) => f.name);
    const { error } = names.length ? await db.storage.from(bucket).remove(names) : { error: null };
    if (error) { console.error("deleting a family:", error.message); return false; }
  }
  return true;
}

export async function signOut(): Promise<void> {
  if (signInWorks) {
    const jar = await cookies(), kept = jar.getAll(), guest = await isGuest();
    for (const { name } of kept) if (name.startsWith("sb-")) jar.delete(name);
    // This device is signed out now. The rest takes seconds, and nobody has to wait for it.
    after(async () => {
      const db = await supabase(kept);
      if (guest) {
        const { data, error: unread } = await db.from("families").select("id, name").maybeSingle();
        if (unread) console.error("guest leaving:", unread.message);
        if (data) await emptyFamily(db, data.id, data.name); // refused for someone invited, who only leaves. Whatever is left goes when the day is over
        const { error } = await db.rpc("forget_guest");
        if (error) console.error("guest leaving:", error.message);
      }
      // This device only; their phone stays signed in.
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) console.error("signing out:", error.message);
    });
  }
  revalidatePath("/", "layout"); // nothing loaded earlier may open again
  redirect("/");
}

export async function createFamily(name: string, language: string, me: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  if (!text(name, 40) || !text(me, 60)) return { error: "Fill in both names." };
  const { data, error } = await (await supabase()).rpc("create_family", { family_name: text(name, 40), family_language: text(language, 20), my_name: text(me, 60) });
  return error ? refusal(error) : { go: `/start?f=${data}` };
}

export async function addPerson(familyId: string, person: { name: string; called: string; relation: string; of: string; also: string[] }): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const family = await getFamily(familyId);
  const name = text(person.name, 60);
  if (!name || !RELATIONS.includes(person.relation as Relation) || !family.people.some((p) => p.id === person.of)) return { error: "Fill in their name and how they are related." };
  const links = linksFor(family.relationships, person.relation as Relation, person.of, person.also);
  if (typeof links === "string") return { error: links };
  const { error } = await (await supabase()).rpc("add_person", { family: familyId, person_name: name, called: text(person.called, 60) || name, links });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function editPerson(familyId: string, id: string, person: { name: string; called: string; born: string; died: string }): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const name = text(person.name, 60), called = text(person.called, 60) || name, birth_year = year(person.born), death_year = year(person.died);
  const now = new Date().getFullYear();
  if (!name) return { error: "Fill in their name." };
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
  if (error?.message.includes("story_teller")) return { error: "They have a story here. Delete it, or correct whose story it is, before removing them." };
  if (error?.message.includes("messages_")) return { error: "They have written in the family chat, so they stay in the tree." };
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

export async function stopInvites(familyId: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).rpc("stop_invites", { family: familyId });
  if (error) return refusal(error);
  revalidatePath("/", "layout"); // those waiting are gone too
  return {};
}

export async function removeMember(familyId: string, person: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).rpc("remove_member", { family: familyId, person });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function leaveFamily(familyId: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).rpc("leave_family", { family: familyId });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return { go: "/start" };
}

/** The database names the audio that is left, 500 at a time, and deletes the rest once there is none. */
export async function deleteFamily(familyId: string, typed: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const done = await emptyFamily(await supabase(), familyId, typed);
  if (!done.error) revalidatePath("/", "layout");
  return done;
}

async function emptyFamily(db: Awaited<ReturnType<typeof supabase>>, familyId: string, typed: string): Promise<Result> {
  const began = Date.now();
  while (Date.now() - began < 15_000) {
    const { data, error } = await db.rpc("delete_family", { family: familyId, typed: text(typed, 40) });
    if (error) return refusal(error);
    const left = data as { bucket: string; name: string }[];
    if (!left.length) return { go: "/start" };
    if (!(await removeAudio(db, left))) return { error: NOT_ALL_GONE };
  }
  return { error: NOT_ALL_GONE };
}

/** Files a request: someone already in the tree by id, or someone new. They are in only once the family says yes. */
export async function askToJoin(token: string, who: string | { name: string; called: string; relation: string; of: string; also: string[] }, language: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const db = await supabase();
  const ask: { person: string | null; added: object | null } = { person: null, added: null };
  if (typeof who === "string") ask.person = who;
  else {
    const name = text(who.name, 60);
    if (!name || !RELATIONS.includes(who.relation as Relation)) return { error: "Fill in your name and how you are related." };
    const { data: invite, error } = await db.rpc("read_invite", { link: token });
    if (error) return refusal(error);
    if (!invite) return { error: REFUSED.expired };
    if (typeof linksFor(invite.ties, who.relation as Relation, who.of, who.also) === "string")
      return { error: who.relation === "brother or sister" ? "Their parents are not in the tree yet, so it cannot show this. Choose another relation or person." : "They already have two parents in the tree. Choose another relation or person." };
    ask.added = { name, called: text(who.called, 60) || name, relation: who.relation, of: who.of, also: who.also.filter((id) => invite.people.some((p: { id: string }) => p.id === id)) };
  }
  const { error } = await db.rpc("ask_to_join", { link: token, ...ask, chosen: Object.hasOwn(LANGUAGES, language) ? language : null });
  if (error?.code === "23503") return { error: "That person is no longer in the tree. Open the link again." };
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function answerRequest(familyId: string, account: string, yes: boolean): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const family = await getFamily(familyId);
  const asked = family.asking?.find((a) => a.account === account);
  if (!asked) return { error: REFUSED.gone };
  // Worked out now: the tree may have changed since they asked.
  const links = yes && asked.relation ? linksFor(family.relationships, asked.relation as Relation, asked.of!, asked.also) : [];
  if (typeof links === "string") return { error: `${asked.called} no longer fits there. ${links}` };
  const { error } = await (await supabase()).rpc("answer_request", { family: familyId, account, yes: yes === true, links });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function addParent(familyId: string, child: string, parent: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).rpc("add_parent", { family: familyId, child, parent });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function setLanguage(familyId: string, language: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  if (!Object.hasOwn(LANGUAGES, language)) return { error: "Choose a language from the list." };
  const { error } = await (await supabase()).rpc("set_language", { family: familyId, chosen: language });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

/** Makes room for a recording and gives the browser an address to send it to. */
export async function startStory(familyId: string, story: { question: string; teller: string; seconds: number; bytes: number }): Promise<Result & { url?: string }> {
  if (!(await getUser())) return SIGN_IN;
  const family = await getFamily(familyId);
  if (!questions.some((q) => q.id === story.question) || !family.people.some((p) => p.id === story.teller)) return { error: "Choose who is speaking." };
  const db = await supabase();
  const { data, error } = await db.rpc("start_story", { family: familyId, question: story.question, teller: story.teller, length: Math.round(story.seconds), size: story.bytes });
  if (error) return refusal(error);
  const place = await db.storage.from("stories").createSignedUploadUrl(`${familyId}/${data}`);
  return place.error ? refusal(place.error) : { url: place.data.signedUrl };
}

export async function swapQuestion(familyId: string, question: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  if (!questions.some((q) => q.id === question)) return WENT_WRONG;
  const { error } = await (await supabase()).rpc("swap_question", { family: familyId, question });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

/** Makes room for a voice note and gives the browser an address to send it to, or none when it has already arrived. */
export async function startNote(familyId: string, id: string, seconds: number, bytes: number): Promise<Result & { url?: string }> {
  if (!(await getUser())) return SIGN_IN;
  const db = await supabase();
  const { data: here, error } = await db.rpc("start_note", { family: familyId, message: id, length: Math.round(seconds), size: bytes });
  if (error) return refusal(error);
  if (here) return {};
  const place = await db.storage.from("notes").createSignedUploadUrl(`${familyId}/${id}`);
  return place.error ? refusal(place.error) : { url: place.data.signedUrl };
}

export async function deleteMessage(familyId: string, id: string, spoken: boolean): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const db = await supabase();
  // Audio first. If the database refuses, or this fails, delete_message keeps the note so it can be tried again.
  const { error: kept } = spoken ? await db.storage.from("notes").remove([`${familyId}/${id}`]) : { error: null };
  if (kept) return refusal(kept);
  const { error } = await db.rpc("delete_message", { family: familyId, message: id });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function retryStory(id: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).rpc("retry_story", { story: id });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function correctStory(familyId: string, id: string, to: { title: string; summary: string; teller: string; paragraphs: { n: number; text: string; text_en: string }[]; voices: Record<string, string | null>; moments: { title: string; date_text: string; place: string; segment: number; year: string }[] }): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  if (!text(to.title, 200) || to.paragraphs.some((p) => !text(p.text, 30000) || !text(p.text_en, 60000))) return { error: "The title and every part need some words." };
  const moments = to.moments.map((m) => ({ title: text(m.title, 200), date_text: text(m.date_text, 200), place: text(m.place, 200), segment: m.segment, year: year(m.year) }));
  const now = new Date().getFullYear();
  if (moments.some((m) => !m.title)) return { error: "Every moment needs a few words for what happened." };
  if (moments.some((m) => m.year !== null && (m.year < 1800 || m.year > now))) return { error: `Years must be between 1800 and ${now}.` };
  const { error } = await (await supabase()).rpc("correct_story", { story: id, new_title: text(to.title, 200), new_summary: text(to.summary, 2000), teller: to.teller, paragraphs: to.paragraphs, voices: to.voices, moments });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

export async function deleteStory(familyId: string, id: string): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const db = await supabase();
  // Audio first. If the database refuses, or this fails, delete_story keeps the story so it can be tried again.
  const { error: kept } = await db.storage.from("stories").remove([`${familyId}/${id}`]);
  if (kept) return refusal(kept);
  const { error } = await db.rpc("delete_story", { story: id });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

/** Takes a story out of its teller's book, or puts it back. The story itself stays. */
export async function leaveOut(story: string, yes: boolean): Promise<Result> {
  if (!(await getUser())) return SIGN_IN;
  const { error } = await (await supabase()).rpc("leave_out", { story, yes: yes === true });
  if (error) return refusal(error);
  revalidatePath("/", "layout");
  return {};
}

/** Finds passages by meaning and by exact words. The words are never saved, and never put in an address. */
export async function search(familyId: string, typed: string): Promise<Result & { passages?: Passage[]; exactOnly?: boolean }> {
  if (!(await getUser())) return SIGN_IN;
  const words = text(typed, 200);
  if (!words) return { error: "Write a few words first." };
  const family = await getFamily(familyId);
  const db = await supabase();
  const counted = await db.rpc("count_search", { family: familyId });
  if (counted.error) return refusal(counted.error);
  // Someone is waiting, and Netlify ends a request after 30 seconds.
  const soon = <T>(work: Promise<T>) => Promise.race([work, new Promise<never>((_, no) => setTimeout(no, 9000, new Error("too slow")))]);
  const missed = (step: string) => (e: Error) => { console.error("search:", step, e.message.slice(0, 80)); };
  const english = (await soon(translate([words])).catch(missed("translate")))?.[0] ?? words;
  const asked = (await soon(embed([asSearch(english)])).catch(missed("embed")))?.[0] ?? null;
  const { data, error } = await db.rpc("find_passages", { family: familyId, asked, typed: wordsOf(words), english: wordsOf(english) });
  if (error) return refusal(error);
  const rows = best(data as Row[], names(family, [...wordsOf(words), ...wordsOf(english)]), !asked);
  // Someone may have added a story since this family was read.
  return { passages: rows.filter((r) => family.stories.some((s) => s.id === r.story)).map((r) => toPassage(family, r)), exactOnly: !asked };
}
