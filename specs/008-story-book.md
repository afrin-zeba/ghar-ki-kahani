# 008: year-end book

**Purpose:** How one person's stories become a book to read, hear and print.

**Status: built 28 Dec 2026.** Look approved and `book.sql` run on the live database the same day. The privacy test passed there too. Waiting for a try on the live site. The look and the PDFs were checked with pretend services.

**Changed by [010](010-readable-stories.md) on 28 Dec 2026:** the whole recording is told as a story, by itself, for the scrapbook and the book alike. So "Make their book", correcting a chapter and "Use their exact words" are gone. This spec describes what is left; "Checked so far" and the acceptance criteria are as they were before that.

One book for each person, made only from the stories they told. The family reads it on a phone, hears the original voice beside each chapter, and prints it or saves it as a PDF.

## Owner decisions in this spec

Approving the spec accepts these five. Any of them can be changed first.

1. **Sarvam turns each story into a readable chapter, in the teller's own "I".** Speech has false starts and repeats, which read badly on paper. How it is told is in 010.
2. **Every chapter also holds the original,** in the language and script it was told in, so that the person who told it can read their own book. English stories have only the English.
3. **A book needs at least 3 finished stories.**
4. **A book always holds all of a person's stories so far.** It can be opened at any time of year, and new stories join as new chapters.
5. **Anyone in the family can open and print a book.** The page reminds them that it holds private family stories.

## What the owner does

1. **Before merging:** runs `supabase/book.sql` on the live database, then the longer `supabase/privacy-test.sql`.
2. Reads one full book beside its stories, and marks anything the person did not say.
3. Checks the price of Sarvam 105B. The introductory price was due to end with 2026.
4. Prints one book, or opens its PDF on a phone.

## What people can do

1. On a person's page, tap **Open their book.** With fewer than 3 stories it says how many more are needed.
2. Read the book, and play the original voice at any chapter.
3. Leave a chapter out of the book, or put it back. The story itself stays.
4. **Print or save as PDF,** using the phone's or computer's own print screen.

## The book

| Page | What it holds |
|---|---|
| Cover | "Dadi's stories", their full name, the family's name, and the years the stories were told in |
| Contents | Every chapter |
| Chapter | Title, the question that was asked, when and where if it was said, the chapter in English, then "In their own words" |
| Last page | How many stories, how long the recordings are together, and: "Written from recordings, with help from Sarvam AI" |

- **Look:** paper, ink and the cursive headings used today. Matchbox labels open the chapters. No drawn people and no photos. It suits any religion.
- **Order:** by the year of each story's first moment, as the timeline shows it. Stories without a year follow, in the order they were told.
- On screen it is one calm page to scroll, not a turning book. The scrapbook cuts off long text and cannot be printed.

## Rules

**Never invent**
- A chapter is written from one story only, never from two or from anything outside it.
- Only the teller's words are rewritten. Another person's stay as they are, under their name.
- The checks on what Sarvam writes are in 010.

**Changes**
- A chapter is written once and kept. Opening the book again costs nothing.
- If the story is corrected later, its chapter is written again.
- Deleting a story removes its chapter at once. PDFs and prints that already exist cannot be taken back.

**Limits and privacy**
- At most 40 chapters a family and 150 for the whole app are written in a day. The rest wait until tomorrow, and the page says so.
- The database enforces that only members read or change a book. There is no public link.
- Only the story's English text goes to Sarvam. The audio does not go again.
- The PDF is made by the reader's own device. Nothing is uploaded, and no copy is kept.

## Screens

| Screen | Change |
|---|---|
| Person | A button: "Open their book" |
| Book, new | The book, with a small bar: Print or save as PDF. It says how many chapters are still being written; until then they show the translated words |
| Chapter | "Leave this out of the book" |
| Printed | No menu, buttons or dark background. A chapter starts on a new page, and a heading is never left alone at the bottom |

## How it is built

- **No new dependency.** Printing uses the browser and a print stylesheet.
- `supabase/book.sql`: tables `chapters` and `chapter_lines`, and a daily count, all changed by `supabase/written.sql`. **There is no table for books:** a book is a person's chapters in order.
- `lib/chapters.ts`: the checks on a reply, and the order of the chapters, with tests.
- `lib/sarvam.ts`: `tidy()`, for one paragraph. 010 uses it when a story is refused.
- `components/Working.tsx` keeps it moving, as it does for stories.
- `app/f/[familyId]/book/[personId]`: the page.
- `scripts/backup.ts`: also copies `chapters` and `chapter_lines`.

**Known traps**
- 105B copies its input back, merges paragraphs or drops sentences when given too much at once (002, 005). Send small parts, and compare lengths.
- The app's reading font has no letters for Tamil, Bengali and several other scripts. Phones fill in their own font, but a PDF must be checked in each.
- Urdu runs right to left, also in print.
- iPhone and Android offer PDF in different places. The button only opens their print screen.

## Acceptance criteria

- [ ] A1. A person with 3 stories gets a book with a cover, contents, 3 chapters and a last page. With 2 stories, the page says one more is needed
- [ ] A2. The owner reads a whole book and finds nothing the person did not say
- [ ] A3. A pretend reply with an added name or number is refused. After three, that paragraph keeps the exact words
- [ ] A4. Stopped after any part, the book finishes later, with no chapter written twice
- [ ] A5. A 20-minute story becomes a complete chapter, with no part of the story missing
- [ ] A6. A correction, exact words and leaving out are each saved and seen by the other member
- [ ] A7. After a story is corrected its chapter is written again, unless it was corrected by hand, and then the page says so
- [ ] A8. Each chapter plays its own recording
- [ ] A9. Saved as a PDF from Chrome, an iPhone and an Android, the book is complete and readable, in all 12 languages the app offers, with Urdu right to left
- [ ] A10. Over the daily limit, the page says so and carries on the next day
- [ ] A11. The privacy test passes: nobody can read, make or change a book in another family, and a signed-out visitor can do none of it
- [ ] A12. Every new or changed screen fits at 375px and 1280px, and works by keyboard
- [ ] A13. It works on the live site. The time and cost of a book with 10 stories are written here

## Checked so far

Boxes stay empty until they work on the real services. Done on 28 Dec 2026, on fictional stories:

- **With pretend services** (`scripts/journeys/book.mjs`): A1, A3 to A8, A10 and A11 pass. For A5, a story of 100 paragraphs.
- **Privacy:** the test now has 105 lines, all PASS on the live database on 28 Dec 2026.
- **PDF (A9), only from Chrome on a Mac:** all 12 languages are readable, and Urdu runs right to left.
- **Real Sarvam:** 27 of 27 paragraphs passed the checks, and nothing was added in the 7 messy ones. About a third of a second each. A reader compared only those 7 with their originals. One smoothed "two hundred, two hundred and ten" into 210.
- **Not checked:** the app itself against the real Supabase, the live site, iPhone and Android PDFs, paper, a real elder's story (A2), the cost of a 10-story book, and use by keyboard beyond every control being reachable.

## Risks

- **A wrong transcript makes a wrong chapter.** Elders' speech is still unproven (002, 004). Stories should be corrected before a book is printed.

## Left out

One book for the whole family, photos, a choice of designs, ordering printed copies, sharing with people outside the family, codes in the printed book that open the recording, reminders in December, and books in languages other than English and the original.
