import type { Family, Question } from "./types.ts";

// Every question must work for anyone: any age, faith, income or schooling. Never name one relative.
const q = (id: string, title: string, text: string, textEn: string): Question => ({ id, title, text, textEn, week: "", print: `/prints/${id}.jpg` });

/** The languages a family can choose. Hindi is written in Roman letters. */
export const LANGUAGES: Record<string, { lang: string; script?: RegExp }> = {
  Hindi: { lang: "hi-Latn" },
  English: { lang: "en" },
  Bengali: { lang: "bn", script: /\p{Script=Bengali}/u },
  Gujarati: { lang: "gu", script: /\p{Script=Gujarati}/u },
  Kannada: { lang: "kn", script: /\p{Script=Kannada}/u },
  Malayalam: { lang: "ml", script: /\p{Script=Malayalam}/u },
  Marathi: { lang: "mr", script: /\p{Script=Devanagari}/u },
  Odia: { lang: "or", script: /\p{Script=Oriya}/u },
  Punjabi: { lang: "pa", script: /\p{Script=Gurmukhi}/u },
  Tamil: { lang: "ta", script: /\p{Script=Tamil}/u },
  Telugu: { lang: "te", script: /\p{Script=Telugu}/u },
  Urdu: { lang: "ur", script: /\p{Script=Arabic}/u },
};

/** The fixed list, in the order families are asked. */
export const questions: Question[] = [
  q("salary", "The First Salary", "Apni pehli kamai ke baare mein batao. Kitni thi, aur uska kya kiya?", "Tell us about your first salary. How much was it, and what did you do with it?"),
  q("radio", "Evenings Before Television", "TV aur phone se pehle shaam kaise guzarti thi?", "How did your family spend its evenings before television and phones?"),
  q("wedding", "The Day You Met", "Apne jeevan saathi se pehli baar kab mile the?", "How did you first meet the person you married?"),
  q("mango", "Childhood Mischief", "Bachpan ki sabse badi shararat kya thi?", "What is the worst mischief you got up to as a child?"),
  q("scooter", "The Trip You Still Talk About", "Woh kaunsa safar tha jo aaj tak yaad hai?", "Which journey do you still talk about?"),
  q("hostel", "College Days", "College ke din, ya us umar ke din, kaise the?", "What were your college days like, or your life at that age?"),
  q("lesson", "What Life Taught You", "Zindagi ki kaunsi seekh aap agli peedhi ko dena chahenge?", "What lesson would you like to pass on to the next generation?"),
  q("school", "School Days", "School ka kaunsa din ya kaunse teacher aaj bhi yaad hain?", "Which school day or teacher do you still remember?"),
  q("friend", "Your Oldest Friend", "Aapka sabse purana dost kaun hai, aur dosti kaise hui?", "Who is your oldest friend, and how did you meet?"),
  q("home", "The Home You Grew Up In", "Jis ghar mein aap bade hue, woh kaisa tha?", "What was the home you grew up in like?"),
  q("food", "The Taste of Home", "Kaunsa khana khaate hi bachpan yaad aa jaata hai?", "Which food takes you straight back to childhood?"),
  q("games", "Games We Played", "Bachpan mein kaunse khel khelte the, aur kiske saath?", "What games did you play as a child, and with whom?"),
  q("hard", "How You Got Through It", "Koi mushkil waqt jo aapne paar kiya? Kis cheez ne himmat di?", "Tell us about a hard time you got through. What kept you going?"),
];

/** A swap on the sample family, which stays on the page. */
export const swapWeek = (asked: Question[], unasked: Question[], stories: Family["stories"], id: string) => {
  const next = unasked.find((x) => x.id === id);
  if (!next) return { asked, unasked };
  const [now, ...past] = asked;
  // An answered question keeps its place on the line. An unanswered one can be asked again later.
  const answered = stories.some((s) => s.questionId === now.id);
  return {
    asked: [{ ...next, week: "This week" }, ...(answered ? [{ ...now, week: "Earlier this week" }] : []), ...past],
    unasked: [...unasked.filter((x) => x.id !== id), ...(answered ? [] : [{ ...now, week: "" }])],
  };
};

/** What is still to come, locked until its week. Once all have been asked, nothing is. */
export const ahead = (asked: Question[], unasked: Question[]) =>
  unasked.filter((q) => !asked.some((a) => a.id === q.id)).map((q, i) => ({ ...q, week: i ? "Coming soon" : "Next week", locked: true }));

export type Ask = { id: string; week: number; current: boolean; at: string };

const day = (at: string) => Date.parse(new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })) / 864e5;
/** Weeks since the family was created, as week_of() counts them in the database. */
export const weekOf = (at: string, created: string) => Math.floor((day(at) - day(created)) / 7);

/** What hangs on the line, newest first, and what can be asked next, in order. */
export function plan(asks: Ask[], stories: { id: string; at: string }[], created: string) {
  // Only questions this version knows. Anything else could not be shown.
  const known = <T extends { id: string }>(list: T[]) => list.filter((x) => questions.some((q) => q.id === x.id));
  const answered = new Set(stories.map((s) => s.id));
  // A question swapped out stays only if it was answered. One answered without being asked takes the date of its first story.
  const all = [
    ...known(asks).filter((a) => a.current || answered.has(a.id)),
    ...known(stories).filter((s, i, stories) => stories.findIndex((x) => x.id === s.id) === i && !asks.some((a) => a.id === s.id)).map((s) => ({ ...s, week: weekOf(s.at, created), current: false })),
  ].sort((a, b) => b.week - a.week || Number(b.current) - Number(a.current) || b.at.localeCompare(a.at));
  const line = all.filter((a, i) => all.findIndex((x) => x.id === a.id) === i);
  if (!asks.length) return { line, next: questions.map((q) => q.id) };

  // Never the same question two weeks running.
  const rest = questions.map((q) => q.id).filter((id) => id !== line[0]?.id);
  const fresh = rest.filter((id) => !line.some((a) => a.id === id));
  const oldest = line.map((a) => a.id).reverse().filter((id) => rest.includes(id));
  const unanswered = oldest.filter((id) => !answered.has(id));
  return { line, next: fresh.length ? fresh : unanswered.length ? unanswered : oldest };
}
