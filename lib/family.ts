import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { families } from "./fixtures";
import { getUser, supabase } from "./supabase";
import { moreQuestions } from "./questions";
import type { Family, Person, Story } from "./types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const COLOURS = families.saxena.people.map((p) => p.label);

type Row = { id: string; name: string; family_name: string; birth_year: number | null; death_year: number | null };
export const toPerson = (r: Row): Person => ({
  id: r.id,
  name: r.name,
  familyName: r.family_name,
  birthYear: r.birth_year ?? undefined,
  deathYear: r.death_year ?? undefined,
  label: COLOURS[parseInt(r.id.slice(0, 8), 16) % COLOURS.length],
});

type StoryRow = { id: string; question_id: string; person_id: string; recorded_by: string | null; seconds: number; status: string; silent: boolean; waits_on: string | null; language: string | null; title: string; summary: string };
const toStory = (r: StoryRow, today: string, mine: boolean): Story => {
  const lang = r.language?.split("-")[0].replace("od", "or"); // Sarvam's code for Odia is its own
  return {
    id: r.id,
    questionId: r.question_id,
    speakerId: r.person_id,
    title: r.title,
    summary: r.summary,
    status: r.status === "ready" ? "ready" : r.status === "failed" ? (r.silent ? "silent" : "failed") : r.waits_on === today ? "waiting" : "processing",
    language: lang ? new Intl.DisplayNames("en", { type: "language" }).of(lang)! : "",
    lang,
    audio: "",
    durationSeconds: r.seconds,
    segments: [],
    events: [],
    mine,
  };
};

/** The same stories with their words and audio, which are too much to load on every page. Links to audio last an hour. */
export async function openStories(family: Family, stories: Story[]): Promise<Story[]> {
  if (!family.joined || !stories.length) return stories;
  const db = await supabase();
  const names = new Map(family.people.map((p) => [p.id, p.familyName]));
  const { data: links, error } = await db.storage.from("stories").createSignedUrls(stories.map((s) => `${family.id}/${s.id}`), 3600);
  if (error) throw new Error(error.message);
  return Promise.all(stories.map(async (story, i) => {
    const audio = links[i].signedUrl ?? "";
    if (story.status !== "ready") return { ...story, audio };
    const [words, moments] = await Promise.all([
      db.from("segments").select("voice, person_id, starts, ends, text, text_en").eq("story_id", story.id).order("n"),
      db.from("events").select("title, date_text, place, segment").eq("story_id", story.id).order("n"),
    ]);
    const wrong = words.error ?? moments.error;
    if (wrong) throw new Error(wrong.message);
    const several = new Set(words.data!.map((w) => w.voice)).size > 1;
    return {
      ...story,
      audio,
      segments: words.data!.map((w) => ({ start: w.starts, end: w.ends, text: w.text, textEn: w.text_en!, voice: w.voice, personId: w.person_id ?? undefined, by: several ? names.get(w.person_id!) ?? "Another voice" : undefined })),
      events: moments.data!.map((e) => ({ title: e.title, dateText: e.date_text, place: e.place, segment: e.segment })),
    };
  }));
}

/** The family a page shows: the sample, or a real one if this person belongs to it. */
export const getFamily = cache(async (id: string): Promise<Family> => {
  if (Object.hasOwn(families, id)) return families[id];
  if (!UUID.test(id)) notFound();
  const user = await getUser();
  if (!user) redirect("/start");
  const db = await supabase();
  // The database itself returns nothing for a family this person is not in.
  const [family, people, ties, members, told] = await Promise.all([
    db.from("families").select("name").eq("id", id).maybeSingle(),
    db.from("people").select("id, name, family_name, birth_year, death_year").eq("family_id", id).order("created_at"),
    db.from("relationships").select("from_id, to_id, kind").eq("family_id", id),
    db.from("members").select("user_id, person_id").eq("family_id", id),
    db.from("stories").select("id, question_id, person_id, recorded_by, seconds, status, silent, waits_on, language, title, summary").eq("family_id", id).order("created_at"),
  ]);
  const error = family.error ?? people.error ?? ties.error ?? members.error ?? told.error;
  if (error) throw new Error(error.message);
  if (!family.data) notFound();
  const meId = members.data!.find((m) => m.user_id === user)?.person_id;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const stories = (told.data as StoryRow[]).filter((s) => s.status !== "uploading").map((s) => toStory(s, today, s.recorded_by === user || s.person_id === meId));
  const [first, ...older] = [...families.saxena.questions, ...moreQuestions];
  return {
    id,
    name: family.data.name,
    meId,
    working: told.data!.filter((s) => s.status !== "ready" && s.status !== "failed").map((s) => s.id).join(),
    joined: members.data!.map((m) => m.person_id),
    people: people.data!.map(toPerson),
    relationships: ties.data!.map((t) => ({ from: t.from_id, to: t.to_id, kind: t.kind })),
    stories,
    // 005 saves the family's own week. Until then: the first question, and any other that has a story.
    questions: [first, ...older.filter((q) => stories.some((s) => s.questionId === q.id)).map((q) => ({ ...q, week: "Earlier" }))],
    messages: [], // 006
  };
});

/** The family someone lands in when they come back. Shortcut: the newest; add a choice if people join several. */
export async function myFamily(): Promise<string | undefined> {
  const user = await getUser();
  if (!user) return;
  const { data, error } = await (await supabase()).from("members").select("family_id").eq("user_id", user).order("joined_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return data[0]?.family_id;
}
