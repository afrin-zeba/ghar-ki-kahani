# 007: timeline, search and leaving

**Purpose:** How to find moments by year or meaning, and how to leave or delete a family.

**Status: approved and built 28 Dec 2026.** The owner approved the look the same day. The live database is ready. Waiting for a try on the live site.

A family can see its moments in the order they happened, find one by describing it, and decide who stays. After this, the pilot with real families can begin.

It is three pieces, built in this order: **timeline, search, leaving and deleting.** Each works without the next, so the build can stop after any of them.

## Owner decisions in this spec

Approving the spec accepts these five. Any of them can be changed first.

1. **A year is shown only when it was said, or can be worked out from an age.** "In 1971" shows 1971. "When I was ten", from someone born in 1943, shows "About 1953". So does "around 1953". Everything else goes under "No date" until someone adds a year.
2. **What people type into search goes to Sarvam,** to be understood by meaning. The page says so. The words are not saved.
3. **Search covers stories, not chat.** 006 promised that chat never goes to Sarvam.
4. **The person who joined first looks after the family.** Only they can remove a member or delete the family. If they leave, it passes to whoever joined next.
5. **Someone who leaves or is removed loses access at once. Their stories and messages stay,** because they belong to the family. They can delete their own first.

## What the owner does

1. **Before merging:** runs `supabase/memories.sql` on the live database, then the longer `supabase/privacy-test.sql`.
2. Looks at the timeline and search screens before they are called done.
3. Tries 10 searches on real stories and says which found the wrong thing.

## What people can do

**Timeline**
1. See the family's moments by year, and tap one to hear it from that exact point in the recording.
2. Correct a moment, add its year, add a missing moment or remove a wrong one, in the Correct form that exists today.

**Search**

3. Type what they remember, in English, Hinglish or their own language: "Papa's first job", "shaadi ki baarish".
4. See up to 10 passages, each with who said it, the words in both languages, and a button that plays from there.

**Leaving and deleting**

5. Leave a family.
6. Stop all invite links, so an old link no longer works. Anyone in the family can.
7. The person who joined first can also remove a member, or delete the whole family.

## Screens

Existing screens keep their look, and the menu at the bottom does not change.

| Screen | Change |
|---|---|
| Stories | The "Line, List" switch gains **Timeline**. A search button beside it |
| Timeline, new | Years down the page, moments under each: what happened, when as it was said, where, and whose story. "No date" comes last |
| Search, new | One box, and the passages found. Before the first search it shows three examples |
| Story, Correct | A "Moments" part: title, when, year, place, and which paragraph says so |
| Family | "Manage family": who has joined, Leave, Stop invite links, and for the first member Remove and Delete family |

- **Empty timeline:** says that moments appear as stories are told, with a button to record.
- **Nothing close enough in search:** says so plainly. It never fills the page with weak guesses.

## Rules

**Timeline**
- A year comes from the words saved with the moment, never from Sarvam's opinion. The code reads a year ("1971"), a decade ("the seventies", shown as "1970s") or the speaker's own age, and nothing else.
- An age counts only when the speaker says it about themself and their birth year is in the tree. It always says "About".
- A year a person typed wins over one the code worked out. It must be between 1800 and this year.
- A year in Sarvam's date that nobody said in the story is dropped when the story is made.
- Every moment still points at the paragraph that says so. One added by hand needs a paragraph too.
- The words as spoken always stay visible beside the year.

**Search**
- Each paragraph of a finished story is prepared for search once, after the story is ready, so nobody waits for it. Stories from before 007 are prepared when someone in the family next opens the app.
- A corrected paragraph is prepared again. A deleted story disappears from search at once.
- The search is put into English first, which fixed the misses in 002. If that fails, the words are searched as typed.
- Names and exact words also count, not only meaning, so "Kamla" finds Kamla.
- At most 100 searches a family and 1,000 for the whole app a day.
- The sample family searches exact words only, because its visitors are not signed in.
- If Sarvam does not answer, the search still looks for the exact words and says that it did.

**Leaving and deleting**
- **The database enforces who may do what, not page code.**
- Removing someone also stops every invite link, or they could walk back in.
- Their card stays in the tree. They can join again with a new link.
- The last member cannot leave. They can delete the family.
- Audio links already opened stop working within an hour, as today.
- Deleting a family asks for its name to be typed, then removes every recording, voice note, story, message and person. Everyone else is shut out first, then the audio goes. Only that day's count of minutes and searches stays, with no names, so that deleting and starting again cannot get round the daily limits. If it is interrupted, trying again finishes it, and nobody else sees a half-deleted family.
- Deleting cannot reach backups on the owner's Mac. The page says that copies may remain in a backup, and the owner deletes old ones.

## How it is built

- **No new dependency, and no database extension.** Changed while building: the plan was `vector`, but plain Postgres compared 2,000 passages in 0.2 seconds, more than a family is likely to have.
- `supabase/memories.sql`: a `year` on events, only for one a person typed; table `passages` (story, paragraph, 768 numbers); a daily count of searches; functions to claim and save passages, to search, to leave, remove, stop links and delete. It replaces `correct_story` so that it also saves moments.
- `lib/years.ts`: from the words of a moment and a birth year to a year, a decade or nothing, with tests.
- `lib/pipeline.ts`: one more step, preparing passages. `translate()` is used as it is. `embed()` now gets the speaker's name and the English, not the original: only then did "Papa's first job" find Papa. `lib/search.ts` holds the cutoffs and the exact words.
- `app/f/[familyId]/timeline` and `app/f/[familyId]/search`: the two pages. Playing from a moment uses the record player's `p` in the address, as today.
- `components/EditStory.tsx` gains Moments. A new `components/Manage.tsx`.
- `scripts/backup.ts`: nothing to add for passages, because they can be made again.
- `scripts/journeys/`: the throwaway database needs the same extension, and `fake.mjs` needs pretend vectors.

**Known traps**
- `may_delete` lets only the teller or recorder remove audio. Deleting a family needs its own rule for the first member, for both `stories` and `notes`.
- Someone who left can now be removed from the tree, unless they have stories or messages. Today's refusal says "They have joined the family", which would be wrong.
- `messages` needs its sender's card in the tree. Leaving must remove the member, never the person.
- A story counts as "being worked on" only until it is ready. Preparing passages must not make a ready story look unfinished.

## Acceptance criteria

**Timeline**
- [ ] A1. Moments with a year, a decade, an age and no date each land in the right place, and show the words as spoken
- [ ] A2. An age without a known birth year, or about somebody else, gives no year
- [ ] A3. Tapping a moment plays the recording from its paragraph
- [ ] A4. A corrected, added or removed moment is saved and seen by the other member

**Search**
- [ ] A5. On the sample recordings, the six searches from 002 behave as they did there: the five with an answer find it first, and the one without says nothing was found
- [ ] A6. On the owner's real stories, at least 8 of 10 searches have the right passage in the first three. The results are written here
- [ ] A7. A story told before 007 becomes findable. A corrected paragraph is found by its new words, and a deleted story is not found
- [ ] A8. Preparing passages stops and resumes without paying twice or delaying the story
- [ ] A9. With Sarvam failing, exact words still work. Over the daily limit, the page says so

**Leaving and deleting**
- [ ] A10. After leaving or being removed, a person can open nothing in the family, and old invite links do not let them back in
- [ ] A11. Only the first member can remove or delete, and the role passes on when they leave
- [ ] A12. After deleting a family no row and no audio file is left, also when it was interrupted halfway

**Everything**
- [ ] A13. The privacy test passes: nobody can search, read moments, remove, or delete in another family, and a signed-out visitor can do none of it
- [ ] A14. Every new or changed screen fits at 375px and 1280px, and works by keyboard
- [ ] A15. It works on the live site

## Checked so far

On 28 Dec 2026, on a computer, against pretend services unless it says otherwise. `node scripts/journeys/memories.mjs` repeats most of it.

- **A1 to A4, A7 to A12, A14 (all but the keyboard):** pass. The boxes stay open until the live try.
- **A13:** the privacy test has 94 lines. All PASS on the live database on 28 Dec 2026.
- **A5, with the real Sarvam on the sample stories:** 16 of 17 searches behaved: all 10 with an answer found it first, and 6 of the 7 without one said so. "grandfather's illness" showed three wrong passages. The cutoffs were chosen on these same stories, so A6 is the real test.
- **Dates:** none of the 8 moments the real Sarvam found in the sample stories came with a year. Expect "No date" to be long at first.
- **Not checked:** the app itself against the real Supabase, the live site, real phones, keyboard only, real stories (A6).

**Known limits**
- After someone's family name is changed in the tree, search knows their older stories by the old name until a paragraph is corrected.
- A single search can take up to about 20 seconds when Sarvam is slow. Then it goes by exact words.

## Risks

- **Search quality in Indian languages is not published by Sarvam** and has been tried only on nine short samples. A6 is the real test. If it fails, search falls back to exact words in both languages, and we say so.
- **Many moments may have no date,** since elders rarely say years. If most land under "No date", the timeline will look thin until families add years.

## Left out

Search in chat, filters, births and deaths on the timeline, maps, several people looking after one family, moving a story to another family, restoring a deleted family, and deleting an email account (the owner can, in Supabase).
