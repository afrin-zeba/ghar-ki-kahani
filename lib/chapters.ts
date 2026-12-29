import type { Paragraph, Segment, Story } from "./types";

const NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const BIG: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000, lakh: 1e5, crore: 1e7 };
// Words that may start a sentence without being in the story. Any other new word with a capital could be a name.
const STARTS = new Set("i a about after afterwards again all along also although always an and another any around as at away back because before being both but by could did do does during each either even eventually ever every everyone everybody everything few finally first for from had has have he her here hers him his how however i if in indeed inside instead into is it its just last later many maybe me meanwhile more most my near neither never next no nobody none nor not nothing now of off often on once one only or other others our out outside over perhaps she should since so some someone sometimes soon still such suddenly that the their them then there these they this those through to together too under until up us was we well were what whatever when whenever where wherever whether which while who whoever whole whose why with within without would yes yet you your".split(" "));

// Lowercase, without accents. "Maa's" is the same name as "Maa".
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const tokens = (text: string) => plain(text).replace(/(\d),(?=\d)/g, "$1").replace(/(?<=\w)[’']\w+/g, "").match(/[a-z]+|\d+/g) ?? [];
const number = (word: string) => (/^\d+$/.test(word) ? Number(word) : BIG[word] ?? (word === "one" ? -1 : NUMBERS.indexOf(word))); // "one day" counts nothing

const DOUBT = /\b(I think|maybe|perhaps|probably|I don['’]t remember|I (?:can['’]t|cannot) remember|not sure|or so|almost|nearly|(?:about|around) (?:an? |half|\d+|\w+ty|\w+teen|ten|eleven|twelve|one|two|three|four|five|six|seven|eight|nine))\b/i;

/**
 * Never invent. Refuses a paragraph that adds a name or a number, turns doubt into fact, or is much shorter or longer than what was said.
 * It cannot see every change of meaning. The exact words stay in Listen.
 * `story` is every paragraph and every speaker's name. `room` is how many times longer than the speech it may be.
 */
export function checked(written: unknown, spoken: string, story: string[], room = 1.2): string {
  const text = typeof written === "string" ? written.trim() : "";
  if (!/[a-z]/i.test(text)) throw new Error("the text is empty");
  const said = new Set(story.flatMap(tokens)), counted = new Set([...said].map(number));
  for (const w of tokens(text)) if (number(w) >= 0 && !counted.has(number(w))) throw new Error(`the number "${w}" was not said`);
  for (const { 0: word, index } of text.matchAll(/\p{Lu}[\p{L}\p{M}]*/gu)) {
    const [w] = tokens(word);
    const starts = /(^|[.!?…:]["'”’)]*\s+|["“‘(]|\n)$/.test(text.slice(0, index));
    if (w && w !== "i" && !said.has(w) && !(starts && STARTS.has(w))) throw new Error(`the word "${word}" was not said`);
  }
  const doubts = (part: string) => part.split(/(?<=[.!?])\s+/).flatMap((sentence) => DOUBT.exec(sentence)?.[0] ?? []);
  const doubt = doubts(spoken);
  if (doubts(text).length < doubt.length) throw new Error(`the speaker was not certain: keep every "${[...new Set(doubt)].join('", "')}"`);
  if (spoken.length > 80 && text.length < spoken.length * 0.45) throw new Error("too much was left out");
  if (text.length > spoken.length * room + 30) throw new Error("it is longer than what was said, so something was added");
  if (text === spoken.trim() && /\b(\w+(?: \w+){1,3}),? \1\b/i.test(text)) throw new Error("it was copied: delete the repeated words");
  return text;
}

// Everyday words a story may use though nobody said them. Words of feeling, thought or reason are left off on purpose: those would be invented.
const EVERYDAY = "able aboard across against allowed among another answered anyone anything arrived ask asked became become began begin behind beside bought brought call called came cannot carried close come comes course cooked day days decide different done down drank earlier earned else end ended exactly except find followed forget forgot found front full gathered gave get give given goes going gone got handed happened heard held herself himself home house inside instead itself keep kept knew know known learned leave left let like little lived long longer look looked made make making matter mine mistake moment money morning moving much must myself name named new night nothing number old ones opened own paid part place problem put ran reached read remaining replied rest returned right rule said same sat saw say saying see seen set short side simply single something start started stay stayed stood stop stopped story straight take taken talk taught tell telling than thing things think time times told took turn turned upon use used very wages waited walked watched way went while whole word words working written wrote year years yourself";
// Five letters, because four would let "happy" pass as "happened" and "heart" as "heard".
const stem = (word: string) => word.replace(/(es|s|ed|ing|d|e)$/, "").replace(/y$/, "i").replace(/(.)\1$/, "$1").slice(0, 5);
const JOINING = new Set([...STARTS, ...EVERYDAY.split(" ")].map(stem));

/** The same for a whole run of paragraphs told as a story. Also refuses speech that still stumbles, and words that were not said. */
export function retold(paragraphs: unknown, spoken: string, story: string[]): string {
  if (!Array.isArray(paragraphs)) throw new Error("the paragraphs are missing");
  const text = checked(paragraphs.map((p) => String(p).trim()).filter(Boolean).join("\n\n"), spoken, story, 1.6); // setting a scene takes words
  if (text.split("\n\n").some((p) => p.length > 600)) throw new Error("a paragraph is too long: give each part of the story its own");
  const stumble = /\b(?!(?:no|yes|come|go|long|again)\b)(\w+(?: \w+)?), \1\b/i.exec(text)?.[0];
  if (stumble) throw new Error(`"${stumble}" is still said twice: say it once`);
  const said = new Set(story.flatMap(tokens).map(stem));
  const added = [...new Set(tokens(text))].filter((w) => w.length > 3 && number(w) < 0 && !said.has(stem(w)) && !JOINING.has(stem(w)));
  if (added.length) throw new Error(`these words were not said, so say it with the speaker's own: ${added.join(", ")}`);
  // The end is what a story is told for, and what Sarvam forgets most.
  const main = (part: string) => [...new Set(tokens(part).filter((w) => w.length > 3).map(stem))].filter((w) => !JOINING.has(w));
  const last = spoken.split(/[.!?]+/).map(main).findLast((words) => words.length) ?? [];
  const ending = new Set(main(text.slice(Math.max(0, Math.min(text.length / 2, text.length - 120)))));
  if (last.filter((w) => ending.has(w)).length < last.length / 2) throw new Error("the end is missing: end where the speaker ends");
  return text;
}

// Said while looking for a word. Only when nothing else hangs on it: "What do you call it in Tamil?" is a question, and "you know my brother" is not one of these.
const FILLER = /(^|[,.!?;…]\s+)(?:what (?:do|did) (?:you|they|we) (?:call|say) (?:it|that|this|them)|what(?:['’]s| is| was) (?:it|that|this) called|how (?:do|should|can) (?:i|we|you) (?:say|put) (?:it|this|that)|how to say(?: it| this)?|you know|i mean|u[mh]+|h+m+)\s*([,.!?;…]+|$)\s*/i;

/** The same words without the fillers. The teller's doubts stay: "I think" and "maybe" are not fillers. */
export function withoutFillers(text: string): string {
  const cut = text.replace(FILLER, (_, before: string, after: string) => (/^[,;]/.test(before) ? (/^[.!]/.test(after) ? `${after} ` : " ") : before));
  if (cut === text) return text;
  const at = text.search(FILLER), starts = !/[,;]/.test(text[at]); // what follows now begins the sentence
  const whole = starts ? cut.slice(0, at) + cut.slice(at).replace(/\p{L}/u, (l) => l.toUpperCase()) : cut;
  return withoutFillers(whole.trim());
}

/** Voices nobody named that hardly spoke, such as one word from the next room. Not every unnamed voice: Sarvam sometimes hears the teller as two people. */
export function strays(segments: { voice?: string; personId?: string | null; textEn: string }[]): boolean[] {
  const words = (voice?: string) => segments.filter((s) => s.voice === voice).reduce((n, s) => n + s.textEn.trim().split(/\s+/).length, 0);
  return segments.map((s) => !!s.voice && !s.personId && words(s.voice) < 10);
}

/** What a recording reads like: its story where that is written, and the translated words where it is not yet. */
export function reading(segments: Segment[], lines: { n: number; upto: number; text: string }[]): Paragraph[] {
  const stray = strays(segments);
  return segments.flatMap(({ textEn, by }, n) => {
    const line = lines.find((l) => l.n <= n && n <= l.upto);
    if (!line) return stray[n] ? [] : { text: withoutFillers(textEn) || textEn, by };
    const first = segments.findIndex((_, i) => i >= line.n && i <= line.upto && !stray[i]); // a line may begin with a stray voice
    return line.n < n || first < 0 ? [] : line.text.split(/\n\s*\n/).map((text, i) => ({ text, by: i ? undefined : segments[first].by }));
  });
}

/** What to show of a recording that is already loaded. */
export const read = (story: Story): Paragraph[] => story.written ?? reading(story.segments, []);

/** Paragraphs spread over the scrapbook's pages, cut only between sentences unless one is longer than a page. A line holds about 31 letters. */
export function pages(paragraphs: Paragraph[], limit = 9): Paragraph[][] {
  const out: Paragraph[][] = [[]];
  let used = 0;
  const lines = (text: string) => Math.ceil(text.length / 31);
  for (const { text, by } of paragraphs) {
    let at = -1; // which paragraph of this page is being filled
    for (const piece of text.match(/[^.!?]+[.!?]*["'”’)]*\s*|[.!?]+\s*/g)!.flatMap((s) => (lines(s) > limit ? s.match(/.{1,300}(\s|$)|.{300}/gs)! : s))) {
      const page = out.at(-1)!, before = at < 0 ? "" : page[at].text;
      const more = lines(before + piece) - lines(before) + (at < 0 && page.length ? 1 : 0);
      if (used && used + more > limit) { out.push([{ text: piece, by: at < 0 ? by : undefined }]); used = lines(piece); at = 0; continue; }
      if (at < 0) at = page.push({ text: piece, by }) - 1; else page[at].text += piece;
      used += more;
    }
  }
  return out;
}

/** Chapters by the first year anyone gave, then the rest in the order they were told. */
export const inOrder = <T extends { year?: number; at?: string }>(chapters: T[]): T[] =>
  [...chapters].sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || (a.at ?? "").localeCompare(b.at ?? ""));
