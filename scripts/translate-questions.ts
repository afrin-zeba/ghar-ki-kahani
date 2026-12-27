// Asks Sarvam for the questions in every language and writes lib/question-words.ts. Only the questions are sent.
//   node --env-file=.env.local scripts/translate-questions.ts
// Run it again after adding a question: lines already there, and corrected by hand, are kept.
import { readFileSync, writeFileSync } from "node:fs";
import { LANGUAGES, questions } from "../lib/questions.ts";
import { words } from "../lib/question-words.ts";
import { pace, translateInto } from "../lib/sarvam.ts";

pace.patient = true;
const file = "lib/question-words.ts";
const top = readFileSync(file, "utf8").split("export const")[0];
for (const [language, { script }] of Object.entries(LANGUAGES)) {
  const left = questions.filter((q) => !words[language]?.[q.id]);
  if (!script || !left.length) continue;
  const made = await translateInto(language, script, left.map((q) => q.textEn));
  words[language] = { ...words[language], ...Object.fromEntries(left.map((q, i) => [q.id, made[i]])) };
  writeFileSync(file, `${top}export const words: Record<string, Record<string, string>> = ${JSON.stringify(words, null, 2)};\n`);
  console.log(`${language}: ${left.length}`);
}
