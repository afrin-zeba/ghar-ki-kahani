export type When = { year: number; label: string };

const UNITS = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const DECADES: Record<string, number> = { thirties: 1930, forties: 1940, fifties: 1950, sixties: 1960, seventies: 1970, eighties: 1980, nineties: 1990 };
const NUMBER = `\\d{1,3}|(?:${TENS.join("|")})(?:[- ](?:${UNITS.slice(0, 9).join("|")}))?|${[...UNITS].reverse().join("|")}`;
// "when I was ten", but not "I was ten months married".
const AGE = new RegExp(`\\b(?:I|(?:the )?speaker) (?:was|turned)(?: (?:only|just|about|around|nearly|almost|maybe))* (${NUMBER})(?=\\s*(?:$|[,.;:!?-]|years? old|or |to |and |when |at ))`, "i");
const AGED = new RegExp(`\\b(?:aged?|at the age of|at age)(?: of)?(?: about| around)? (${NUMBER})\\b|\\b(${NUMBER})[- ]years?[- ]old\\b`, "i");

const count = (word: string) => {
  const [ten, one] = word.toLowerCase().split(/[- ]/);
  return Number(word) || (TENS.includes(ten) ? 20 + 10 * TENS.indexOf(ten) + (one ? UNITS.indexOf(one) + 1 : 0) : UNITS.indexOf(ten) + 1);
};

/**
 * The year in the words saved with a moment: one that was said, a decade, or the speaker's own age. Never a guess.
 * `said` is the paragraph it came from, which must show that an age is the speaker's own.
 */
export function when(words: string, said = "", birthYear?: number, thisYear = new Date().getFullYear()): When | undefined {
  const real = (year: number, label: string) => (year >= 1800 && year <= thisYear ? { year, label } : undefined);
  const decade = /\b(1[89]\d0|20\d0)[’']?s\b/.exec(words)?.[1] ?? DECADES[/\b(?:the|nineteen)(?: (?:early|mid|late))?[- ](\w+ties)\b/i.exec(words)?.[1].toLowerCase() ?? ""];
  if (decade) return real(+decade, `${decade}s`);
  const year = /\b(1[89]\d\d|20\d\d)\b/.exec(words)?.[1];
  if (year) return real(+year, /\b(about|around|circa|before|after|nearly|almost|maybe)\b/i.test(words) ? `About ${year}` : year);
  const own = AGE.exec(words)?.[1], aged = AGED.exec(words);
  const age = own ?? (aged && AGE.exec(said)?.[1]);
  if (!birthYear || !age || (aged && !own && count(aged[1] ?? aged[2]) !== count(age))) return;
  return real(birthYear + count(age), `About ${birthYear + count(age)}`);
}
