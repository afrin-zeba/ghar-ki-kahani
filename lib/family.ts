import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { families } from "./fixtures";
import { getUser, supabase } from "./supabase";
import { inLanguage } from "./language";
import { plan, questions, weekOf, type Ask } from "./questions";
import { when } from "./years";
import { inOrder, reading } from "./chapters";
import type { Asking, Chapter, Family, Message, Moment, Person, Question, Story } from "./types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const COLOURS = families.saxena.people.map((p) => p.label);

type Row = { id: string; name: string; family_name: string; birth_year?: number | null; death_year?: number | null };
export const toPerson = (r: Row): Person => ({
  id: r.id,
  name: r.name,
  familyName: r.family_name,
  birthYear: r.birth_year ?? undefined,
  deathYear: r.death_year ?? undefined,
  label: COLOURS[parseInt(r.id.slice(0, 8), 16) % COLOURS.length],
});

type StoryRow = { id: string; question_id: string; person_id: string; recorded_by: string | null; seconds: number; status: string; silent: boolean; waits_on: string | null; language: string | null; title: string; summary: string; created_at: string; sample: string | null };
const toStory = (r: StoryRow, today: string, mine: boolean, trial: boolean): Story => {
  const lang = r.language?.split("-")[0].replace("od", "or"); // Sarvam's code for Odia is its own
  return {
    id: r.id,
    questionId: r.question_id,
    speakerId: r.person_id,
    at: r.created_at,
    title: r.title,
    summary: r.summary,
    status: r.status === "ready" ? "ready" : r.status === "failed" ? (r.silent ? "silent" : "failed") : r.waits_on === today ? "waiting" : trial && r.status === "uploaded" ? "turn" : "processing",
    language: lang ? new Intl.DisplayNames("en", { type: "language" }).of(lang)! : "",
    lang,
    audio: r.sample ?? "",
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
    const audio = story.audio || (links[i].signedUrl ?? "");
    if (story.status !== "ready") return { ...story, audio };
    const [words, moments, lines] = await Promise.all([
      db.from("segments").select("voice, person_id, starts, ends, text, text_en").eq("story_id", story.id).order("n"),
      db.from("events").select("title, date_text, place, segment, year").eq("story_id", story.id).order("n"),
      db.from("chapter_lines").select("n, upto, text").eq("story_id", story.id).order("n"),
    ]);
    const wrong = words.error ?? moments.error ?? lines.error;
    if (wrong) throw new Error(wrong.message);
    const several = new Set(words.data!.map((w) => w.voice)).size > 1;
    const segments = words.data!.map((w) => ({ start: w.starts, end: w.ends, text: w.text, textEn: w.text_en!, voice: w.voice, personId: w.person_id ?? undefined, by: several ? names.get(w.person_id!) ?? "Another voice" : undefined }));
    return {
      ...story,
      audio,
      segments,
      written: reading(segments.map((s) => (s.personId === story.speakerId ? { ...s, by: undefined } : s)), lines.data!), // the teller says "I", so only others are named
      events: moments.data!.map((e) => ({ title: e.title, dateText: e.date_text, place: e.place, segment: e.segment, year: e.year ?? undefined })),
    };
  }));
}

/** Every moment in the family, oldest first, then those nobody dated. */
export async function openMoments(family: Family): Promise<Moment[]> {
  type Row = { story: string; title: string; date_text: string; place: string; segment: number; year: number | null; person: string | null; said: string };
  let rows: Row[] = family.stories.flatMap((s) => s.events.map((e) => ({ ...e, story: s.id, date_text: e.dateText, year: e.year ?? null, person: s.speakerId, said: s.segments[e.segment].textEn })));
  if (family.joined) {
    const { data, error } = await (await supabase()).rpc("moments", { family: family.id });
    if (error) throw new Error(error.message);
    rows = data;
  }
  return rows.map((r) => {
    const story = family.stories.find((s) => s.id === r.story)!;
    const read = when(r.date_text, r.said, family.people.find((p) => p.id === r.person)?.birthYear);
    return { title: r.title, dateText: r.date_text, place: r.place, segment: r.segment, year: r.year ?? read?.year, when: r.year ? String(r.year) : read?.label, storyId: story.id, questionId: story.questionId, tellerId: story.speakerId };
  }).sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999)); // the rest stay in the order they were told
}

/** The family a page shows: the sample, or a real one if this person belongs to it. */
export const getFamily = cache(async (id: string): Promise<Family> => {
  if (Object.hasOwn(families, id)) return families[id];
  if (!UUID.test(id)) notFound();
  const user = await getUser();
  if (!user) redirect("/start");
  const db = await supabase();
  // The database itself returns nothing for a family this person is not in.
  const [family, people, ties, members, told, rows, chapters, asking] = await Promise.all([
    db.from("families").select("name, language, created_at, deleting, ends_at, trial_uses").eq("id", id).maybeSingle(),
    db.from("people").select("id, name, family_name, birth_year, death_year").eq("family_id", id).order("created_at"),
    db.from("relationships").select("from_id, to_id, kind").eq("family_id", id),
    db.from("members").select("user_id, person_id, language").eq("family_id", id).order("joined_at"),
    db.from("stories").select("id, question_id, person_id, recorded_by, seconds, status, silent, waits_on, language, title, summary, created_at, searchable, sample").eq("family_id", id).order("created_at"),
    db.from("questions").select("question_id, week, current, asked_at").eq("family_id", id),
    db.from("chapters").select("story_id, done, waits_on").eq("family_id", id),
    db.rpc("waiting", { family: id }),
  ]);
  const error = family.error ?? people.error ?? ties.error ?? members.error ?? told.error ?? rows.error ?? chapters.error ?? asking.error;
  if (error) throw new Error(error.message);
  if (!family.data) notFound();
  const me = members.data!.find((m) => m.user_id === user), meId = me?.person_id;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const stories = (told.data as StoryRow[]).filter((s) => s.status !== "uploading").map((s) => toStory(s, today, s.recorded_by === user || s.person_id === meId, !!family.data!.ends_at));

  const created = family.data.created_at, language = me?.language ?? family.data.language;
  const now = new Date().toISOString(), week = weekOf(now, created);
  const asks = rows.data!.map((r): Ask => ({ id: r.question_id, week: r.week, current: r.current, at: r.asked_at }));
  const answers = told.data!.filter((s) => s.status !== "uploading").map((s) => ({ id: s.question_id, at: s.created_at }));
  if (!asks.some((a) => a.current && a.week >= week)) {
    // The first visit of the week brings the new question, or the one someone else brought a moment ago.
    const opened = await db.rpc("open_week", { family: id, question: plan(asks, answers, created).next[0] });
    if (opened.error) throw new Error(opened.error.message);
    asks.push({ id: opened.data, week, current: true, at: now });
  }
  const { line, next } = plan(asks, answers, created);
  const show = (id: string, week = "") => ({ ...inLanguage(language, questions.find((q) => q.id === id)!), week });
  return {
    id,
    name: family.data.name,
    meId,
    language,
    working: told.data!.filter((s) => (s.status === "ready" ? !s.searchable && s.waits_on !== today : s.status !== "failed")).map((s) => s.id)
      .concat(chapters.data!.filter((c) => !c.done && c.waits_on !== today).map((c) => `book ${c.story_id}`)).join(),
    trial: family.data.ends_at ? { recorded: told.data!.some((s) => s.status !== "uploading" && !s.sample) || (!!family.data.trial_uses.recordings && !told.data!.some((s) => s.status === "uploading")) } : undefined,
    deleting: family.data.deleting,
    joined: members.data!.map((m) => m.person_id),
    asking: asking.data.map((a: Asking) => ({ ...a, email: a.email || "Guest" })),
    people: people.data!.map(toPerson),
    relationships: ties.data!.map((t) => ({ from: t.from_id, to: t.to_id, kind: t.kind })),
    stories,
    questions: line.map((a, i) => show(a.id, !i ? "This week" : a.week === week ? "Earlier this week" : new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }))),
    unasked: next.map((id) => show(id)),
    messages: [], // only the chat page loads them, with openChat
  };
});

/** A person's book: every ready story they told, in order. */
export async function openBook(family: Family, person: Person): Promise<Chapter[]> {
  const stories = await openStories(family, family.stories.filter((s) => s.speakerId === person.id && s.status === "ready"));
  const moments = await openMoments(family); // dated ones come first
  const rows = new Map<string, { left_out: boolean; done: boolean; waits_on: string | null }>();
  if (family.joined) {
    const { data, error } = await (await supabase()).from("chapters").select("story_id, left_out, done, waits_on").eq("family_id", family.id);
    if (error) throw new Error(error.message);
    for (const r of data) rows.set(r.story_id, r);
  }
  return inOrder(stories.map((story) => {
    const row = rows.get(story.id), first = moments.find((m) => m.storyId === story.id);
    return {
      story, at: story.at, year: first?.year, when: first?.when ?? first?.dateText ?? "", place: first?.place ?? "",
      question: [...family.questions, ...family.unasked].find((q) => q.id === story.questionId)!,
      state: !row || row.done ? "ready" as const : row.waits_on ? "waiting" as const : "writing" as const,
      leftOut: !!row?.left_out,
    };
  }));
}

const PAGE = 100;
/** The newest messages, or those from a moment on and a page before it, with the ready stories told between them. */
export async function openChat(id: string, from: string) {
  if (!UUID.test(id)) return;
  const db = await supabase();
  // Asked first, so that whatever arrives while the rest loads still counts as news.
  const news = await db.rpc("chat_news", { family: id });
  if (news.error) throw new Error(news.error.message);
  const list = () => db.from("messages").select("id, person_id, at, text, bytes, question_id, sample").eq("family_id", id);
  const start = Number.isNaN(Date.parse(from)) ? undefined : from;
  const older = await (start ? list().lt("at", start) : list()).order("at", { ascending: false }).limit(PAGE + 1);
  if (older.error) throw new Error(older.error.message);
  const rows = older.data.slice(0, PAGE).reverse();
  for (let n = 0; start; n += 1000) { // Supabase hands out at most 1,000 rows at a time
    const { data, error } = await list().gte("at", start).order("at").range(n, n + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const more = older.data.length > PAGE;
  const notes = rows.filter((r) => r.bytes).map((r) => `${id}/${r.id}`);
  const links = notes.length ? await db.storage.from("notes").createSignedUrls(notes, 3600) : { data: [], error: null };
  if (links.error) throw new Error(links.error.message);
  const audio = new Map(links.data.map((l) => [l.path, l.signedUrl]));
  const family = await getFamily(id);
  const name = (id: string) => (id === family.meId ? "You" : family.people.find((p) => p.id === id)!.familyName);
  const title = (id: string) => [...family.questions, ...family.unasked].find((q) => q.id === id)?.title ?? "another one";
  const messages: Message[] = [
    ...rows.map((r) => ({
      id: r.id, fromId: r.person_id, at: r.at, audio: r.sample ?? (r.bytes ? audio.get(`${id}/${r.id}`) ?? "" : undefined), notice: !!r.question_id,
      text: r.question_id ? `${name(r.person_id)} changed this week’s question to “${title(r.question_id)}”` : r.text ?? undefined,
    })),
    ...family.stories.filter((s) => s.status === "ready" && (!more || s.at! >= rows[0].at)).map((s) => ({ id: s.id, fromId: s.speakerId, at: s.at!, storyId: s.id })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return { messages, version: news.data.version as string, full: news.data.full as boolean, earlier: more ? (rows[0].at as string) : undefined };
}

/** The family someone lands in when they come back. Shortcut: the newest; add a choice if people join several. */
export async function myFamily(): Promise<string | undefined> {
  const user = await getUser();
  if (!user) return;
  const { data, error } = await (await supabase()).from("members").select("family_id").eq("user_id", user).order("joined_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return data[0]?.family_id;
}
