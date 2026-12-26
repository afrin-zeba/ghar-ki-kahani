import type { Family, Question } from "./types.ts";

// Every question must work for anyone: any age, faith, income or schooling. Never name one relative.
const q = (id: string, title: string, text: string, textEn: string): Question => ({ id, title, text, textEn, week: "", print: `/prints/${id}.jpg` });

/** Questions not asked yet. The family can swap one in when nobody can answer this week's. */
export const moreQuestions: Question[] = [
  q("school", "School Days", "School ka kaunsa din ya kaunse teacher aaj bhi yaad hain?", "Which school day or teacher do you still remember?"),
  q("friend", "Your Oldest Friend", "Aapka sabse purana dost kaun hai, aur dosti kaise hui?", "Who is your oldest friend, and how did you meet?"),
  q("home", "The Home You Grew Up In", "Jis ghar mein aap bade hue, woh kaisa tha?", "What was the home you grew up in like?"),
  q("food", "The Taste of Home", "Kaunsa khana khaate hi bachpan yaad aa jaata hai?", "Which food takes you straight back to childhood?"),
  q("games", "Games We Played", "Bachpan mein kaunse khel khelte the, aur kiske saath?", "What games did you play as a child, and with whom?"),
  q("hard", "How You Got Through It", "Koi mushkil waqt jo aapne paar kiya? Kis cheez ne himmat di?", "Tell us about a hard time you got through. What kept you going?"),
];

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
