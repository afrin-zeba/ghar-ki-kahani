import type { Family } from "./types";

export type Passage = { storyId: string; questionId: string; title: string; who: string; n: number; text: string; textEn: string; lang?: string };
export type Row = { story: string; n: number; person: string | null; text: string; text_en: string; close: number | null; words: number };

const SMALL = new Set("the and was were did does what when where who whom how why which that this with from for about his her him she they them our their your you had has have are not into ever kya kab kaise kahan kaun mein aur tha thi the hai hain kar ka ki ke ko se".split(" "));

/** The words worth matching exactly. Marks belong to letters in Indian scripts. */
export const wordsOf = (text: string) => [...new Set((text.toLowerCase().replace(/[’']s\b/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !SMALL.has(w)))];

/**
 * The best 10, or none when nothing is close. Measured with Sarvam's embeddinggemma-2 on the sample stories (see spec 007):
 * right answers scored 0.669 and up, wrong ones mostly under 0.66. A name in the search lifts everything that person said by about 0.07.
 */
export function best(rows: Row[], named: boolean, exactOnly: boolean): Row[] {
  const enough = named ? 0.74 : 0.665;
  const score = (r: Row) => (r.close ?? 0) + r.words * 0.1;
  return rows.filter((r) => (exactOnly ? r.words >= 0.5 : r.words === 1 || (r.close ?? 0) >= enough)).sort((a, b) => (exactOnly ? b.words - a.words : score(b) - score(a))).slice(0, 10);
}

/** Whether a search mentions somebody by the name the family uses, or by their first name. */
export const names = (family: Family, words: string[]) => family.people.some((p) => words.includes(p.familyName.toLowerCase()) || words.includes(p.name.split(" ")[0].toLowerCase()));

export const toPassage = (family: Family, r: Row): Passage => {
  const story = family.stories.find((s) => s.id === r.story)!;
  const who = family.people.find((p) => p.id === (r.person ?? story.speakerId))!.familyName;
  return { storyId: story.id, questionId: story.questionId, title: story.title, who: r.person ? who : `In ${who}’s story`, n: r.n, text: r.text, textEn: r.text_en, lang: story.lang };
};

/** The sample family's search: exact words only, because nobody is signed in to pay for Sarvam. */
export function searchSample(family: Family, typed: string): Passage[] {
  const words = wordsOf(typed);
  const share = (text: string) => { const has = wordsOf(text); return words.length ? words.filter((w) => has.includes(w)).length / words.length : 0; };
  const rows = family.stories.flatMap((s) => s.segments.map((g, n): Row => ({ story: s.id, n, person: g.personId ?? s.speakerId, text: g.text, text_en: g.textEn, close: null, words: share(`${g.text} ${g.textEn}`) })));
  return best(rows, false, true).map((r) => toPassage(family, r));
}
