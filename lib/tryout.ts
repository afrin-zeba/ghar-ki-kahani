import "server-only";
import { families } from "./fixtures";
import meanings from "./sample-meanings.json";

const { name, meId, people, relationships, stories, questions, messages } = families.saxena;
const DAY = 24 * 60;

/** The sample family as start_trial() in supabase/guests.sql saves it, so a guest begins with stories to find. "ago" is in minutes. */
export const sample = {
  name, me: meId,
  people: people.map((p) => ({ key: p.id, name: p.name, called: p.familyName, born: p.birthYear, died: p.deathYear })),
  ties: relationships,
  questions: questions.map((q) => q.id),
  // Each told the day after its question was asked, and this week's a day ago.
  stories: stories.map((s, i) => ({
    key: s.id, question: s.questionId, teller: s.speakerId, audio: s.audio, seconds: s.durationSeconds, language: { Hindi: "hi-IN", English: "en-IN" }[s.language], title: s.title, summary: s.summary,
    ago: questions.findIndex((q) => q.id === s.questionId) * 7 * DAY + DAY - i, written: s.written!.map((p) => p.text).join("\n\n"), events: s.events,
    segments: s.segments.map((g, n) => ({ starts: g.start, ends: g.end, text: g.text, text_en: g.textEn, meaning: (meanings as Record<string, number[][]>)[s.id][n] })),
  })),
  // The story among them shows by itself.
  messages: messages.filter((m) => !m.storyId).map((m, i) => ({ from: m.fromId, text: m.text, audio: m.audio, seconds: m.audio && 5, ago: DAY + (i < 2 ? 20 - i * 8 : -10 * i) })),
};
