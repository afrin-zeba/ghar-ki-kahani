# 009: each person's question language

**Purpose:** Lets each family member pick the language their weekly questions appear in.

**Status: built 28 Dec 2026.** The owner ran the database step and the privacy test on the live database the same day. Waiting for a try on the live site.

In one family the father may think in Hindi and the mother in Tamil. Today both see the weekly question in the language picked when the family was created. After this, each person sees it in their own.

Recordings do not change: Sarvam already detects the language of each one.

## Owner decisions in this spec

Approving the spec accepts these three. Any of them can be changed first.

1. **The choice belongs to the person signed in, in that family.** It follows them to every phone they sign in on. Nobody can set it for somebody else.
2. **Until someone chooses, they see the family's language,** as today.
3. **The recording page has its own language picker,** for recording someone who has no account. A daughter can show her mother the question in Tamil, and her own choice stays Hindi. It lasts only while that page is open.

## What the owner does

1. **Before merging:** runs `supabase/own-language.sql` on the live database, after `book.sql`, then the longer `supabase/privacy-test.sql`.
2. Looks at the three changed screens.

## What people can do

1. **When joining by link,** choose "Language for your weekly question". It starts on the family's language.
2. **Later, on the Family page under "Manage family",** change it at any time.
3. **On the recording page,** under the question, pick another language for this recording.

## Rules

- The picker on the recording page starts on the person's own language and saves nothing. It changes only the words of the question: Sarvam still detects the language that is spoken.
- With no question on the page ("Tell a story"), there is no picker.
- The same question is asked of everyone. Only its words differ.
- It changes wherever the question shows: line, question page, recorder and chat. English stays underneath, as now. On a phone the chat shows only the question's title, as before, but its "Change question" list shows each question in the person's language.
- The 12 languages are those offered when a family is created. The 10 that nobody has checked are still unchecked (005).
- The page's buttons and headings stay in English. Stories stay in their original language and English.
- The database enforces that people change only their own choice.
- If saving the choice fails while joining, they have still joined, and can choose again under "Manage family".

## How it is built

- **No new dependency, and no Sarvam calls.** All the translations are already in `lib/question-words.ts`.
- `supabase/own-language.sql`: a `language` on `members`, empty until chosen; a function `set_language` for the caller's own row; and `read_invite` also gives the family's language, only after sign-in.
- `lib/language.ts`: one question in any language. `lib/family.ts` uses the person's language, or else the family's.
- `components/Language.tsx`: the list of languages, shared by the four places that offer it.
- `components/Join.tsx` and `components/Manage.tsx`: the choice.
- `components/Recorder.tsx`: the picker. It looks the words up itself, because in the sample family the question can be swapped without the server knowing. That adds the translations, 23 KB before compression, to the recording page. *(Changed while building: the page was to pass them in.)*
- 005 left out changing the language after a family is created. This replaces that, person by person.

## Acceptance criteria

- [ ] A1. Two members with different languages see the same question, each in their own, on the line's question page, the recorder and chat
- [ ] A2. Someone who has not chosen sees the family's language
- [ ] A3. A choice made while joining or under "Manage family" is still there after signing in on another device
- [ ] A4. Swapping the question changes it for both, each in their own language
- [ ] A5. The privacy test passes: nobody can change another person's choice, in their own family or another, and a signed-out visitor can change none
- [ ] A6. On the recording page, picking Tamil shows the question in Tamil at once, with English underneath. Nothing already recorded or chosen on the page is lost, and the person's own language is unchanged afterwards
- [ ] A7. All three changed screens fit at 375px and 1280px, and work by keyboard
- [ ] A8. It works on the live site

## Checked so far

Boxes stay empty until they work on the real services. On 28 Dec 2026, with pretend services (`scripts/journeys/language.mjs`), A1 to A4 and A6 pass, and the three screens fit at 375px and 1280px. The privacy test has 109 lines, all PASS on a throwaway database.

**Not checked:** the app itself against the real Supabase, the live site, real phones, use by keyboard beyond reaching the recording page's picker, and the 10 translations nobody has read (005).

## Left out

The whole app in other languages, stories translated into languages other than English, two languages in one recording, translating chat, and remembering a language for someone without an account.
