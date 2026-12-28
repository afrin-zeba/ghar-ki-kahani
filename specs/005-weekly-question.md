# 005: weekly question

**Purpose:** How each family gets one new question a week, and can swap it.

**Status: approved and built 27 Dec 2026.** Waiting for the owner to read the translations, the database step and a try on the live site.

Each family gets a new question every week, in its own language. Anyone can swap it, and the change is saved and seen by everyone. Today a real family sees one question forever, always in Hinglish, and a swap is forgotten on the next visit.

## Owner decisions in this spec

Approving the spec accepts these three. Any of them can be changed first.

1. **A family's week starts on the weekday it was created.** A family started on a Thursday gets a new question every Thursday, so its first question always lasts seven full days. The other choice was one fixed day for everyone, which could give a new family only one day with its first question.
2. **Sarvam translates the 13 questions once, and they are shown even in languages nobody has checked yet.** The English stays underneath, as now, so a clumsy line can still be understood. The owner checks the languages they or a relative can read. Only the questions are sent, no family data.
3. **Anyone in the family can swap the question at any time.** If two people swap at once, the later one counts.

## What the owner does

1. **Before pushing:** pastes `supabase/questions.sql` into Supabase's SQL editor and runs it, then runs `supabase/privacy-test.sql` again.
2. Reads the translated questions in `lib/question-words.ts` in the languages they know, and says what sounds wrong.
3. Pushes.

## What people can do

1. **See this week's question** on the line, on the question page, in the recorder and at the top of chat, in the family's language with English underneath.
2. **See what is coming:** the questions not asked yet hang on the line, locked, in the order they will be asked. Nothing opens them early except choosing one as this week's, in chat. *(Added 28 Dec 2026.)*
3. **Get a new one each week.** Earlier questions stay on the line with their date, answered or not, and can still be answered.
4. **Swap it** in chat, as now. An answered question keeps its place and its stories. An unanswered one goes back to the list and can come up again.

## Rules

- **Order:** the fixed list, starting with "The First Salary", skipping any already asked.
- **The new question appears when someone first opens the app that week.** Nothing runs on a schedule. Two people opening at the same moment get the same question.
- **Quiet weeks leave no gap.** If nobody opens the app for three weeks, the next visit brings one new question, not three.
- **When all 13 have been asked,** the unanswered ones come round again, oldest first. When every one is answered, the list starts again, oldest first, and new answers join the old ones. The same question never comes two weeks running, even if it is the only one unanswered. More questions need more matchbox pictures, which is separate work.
- **A recording keeps the question it was started with,** even if someone swaps while it is being made.
- Weeks change at midnight in India.
- An English family sees the English once, not twice. Hindi stays in Roman letters, as approved with the UI. Titles stay in English.
- The database enforces that only members read or change their family's questions.
- The sample family stays as it is.
- Families that exist today keep their stories. Their first week starts with "The First Salary".

## Screens

No new screens, and the look does not change.

| Screen | Change |
|---|---|
| Line, question, record, chat | The family's own questions, in its language |
| Chat, swap | Saved for everyone. If saving fails, the question stays as it was and the page says so |
| Chat, note | "Chat is still being built" now covers messages only, until 006 |

## How it is built

- **No new dependency.**
- `supabase/questions.sql`: table `questions` (family, week, question id, when asked, whether it is that week's current one), its access rule, and two functions: open this week, and swap.
- `lib/questions.ts`: all 13 questions in one ordered list, and `plan`, which works out the line and what comes next, with tests.
- `lib/question-words.ts`: the translations, made once by `scripts/translate-questions.ts` and then corrected by hand. The website never calls Sarvam for this.
- `lib/family.ts`: loads the family's questions. `components/Week.tsx`: a real swap is saved; the sample's stays on the page, as now.

## Acceptance criteria

- [ ] A1. A new family sees "The First Salary" for seven days, then the next question. The first keeps its place on the line, with its date
- [ ] A2. Two people opening the app at the start of a week see the same question, and only one is added
- [ ] A3. After three weeks away there is one new question, not three
- [ ] A4. A swap is seen by the other member and is still there after closing the browser. An answered question keeps its stories, and an unanswered one returns to the list
- [ ] A5. A swap made during someone's recording does not change which question it answers
- [ ] A6. After all 13, unanswered questions come round again, and nothing breaks when all are answered
- [ ] A7. Each of the 12 languages shows all 13 questions, in that language's script except Hindi, with English underneath. English families see it once
- [ ] A8. The owner has read the languages they know. The languages nobody has checked are listed here
- [ ] A9. The privacy test passes: nobody can read or change another family's questions
- [ ] A10. Stories recorded before this feature are still there, under the right question
- [ ] A11. Every changed screen fits at 375px and 1280px, and works by keyboard
- [ ] A12. It works on the live site

## Checked so far, 27 Dec 2026

No box is ticked until it works with the real Supabase project and the live site.

- **Database:** the privacy test passes on a throwaway Postgres, all lines.
- **A1 to A6, A10 and A11** passed in Chrome with two pretend people, against the stand-in for Supabase: `scripts/journeys/questions.mjs`. By keyboard, only the swap was tried.
- **A7:** Hindi and English pass. The other 10 languages were translated by Sarvam on 27 Dec 2026, one question at a time, because it copied the English back when given all 13. 16 of the 130 lines were then corrected by Claude: wrong meaning, informal "you" or bad grammar.
- **A8:** no person has read the translations yet. All 10 are unchecked: Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu.
- **On phones, chat shows only the question's title,** because the approved layout hides the rest there. The question and record pages show it in full.
- `npm run backup` already copies `questions`, which 006 had planned to add.

## Left out

Reminders, questions written by AI or by the family, questions read aloud, more than 13 questions, changing a family's language after it is created (the owner can change it in Supabase), and a line in chat saying who swapped (006).
