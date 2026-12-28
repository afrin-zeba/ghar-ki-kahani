import { words } from "./question-words.ts";
import { LANGUAGES, questions } from "./questions.ts";
import type { Question } from "./types.ts";

/** The same question in another language, whichever one it is in now. */
export const inLanguage = (language: string, q: Question): Question => {
  const text = language === "Hindi" ? questions.find((x) => x.id === q.id)?.text : words[language]?.[q.id];
  return { ...q, text: text ?? q.textEn, lang: text ? LANGUAGES[language].lang : "en" };
};
