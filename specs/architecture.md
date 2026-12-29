# Architecture

**Purpose:** How the app is put together, which services it uses, and why.

Agreed direction, plan approved 26 Dec 2026. The UI is built and frozen: existing screens keep their look and layout.

## Tech stack

| Need | Choice | Why |
|---|---|---|
| Website and server | Next.js (App Router, TypeScript) on Netlify, free plan | One codebase, no separate backend |
| Database, sign-in, audio files | Supabase, Mumbai region, free plan | Postgres, auth, private storage and search in one place |
| Background work | An open page asks for the next step; resumed when someone opens the app | No scheduled jobs and no queue service |
| Styling and animation | CSS Modules and CSS animation; Three.js for the photo line and record player | Real light, bending paper and shadows need 3D. Loaded only on those screens. |
| AI | Sarvam only | See below |

Dependencies: `next`, `react`, `react-dom`, `three`, `@supabase/supabase-js`, `@supabase/ssr`. Sarvam is called with plain requests from `lib/sarvam.ts`. Tests use Node's built-in runner.

## Sarvam: what the docs say today (25 Dec 2026)

| Job | Model | Facts that shape the design |
|---|---|---|
| Speech to text | `saaras:v4`, batch API | Speaker labels exist **only in batch**, and the normal API stops at 30 seconds. So every recording uses batch, with `language_code: "unknown"` for auto-detection. `keyterms` takes up to 50 names and places, so we pass the family's. |
| Extraction, translation, chapters | `sarvam-105b` at `/v2/chat/completions` | Supports JSON schema output. Output may be capped at 4,096 tokens on the lowest plan, so long transcripts are translated in chunks. |
| Memory search | `embeddinggemma-2` at `/v2/embeddings` | 768 dimensions. Needs task prefixes on queries and documents. Indian-language quality is unpublished, so we test it. |

**Change from your list:** Sarvam 105B does the English translation instead of Mayura / Sarvam Translate. It costs far less (₹25 per million output tokens against ₹2 per 1,000 characters), handles casual speech, and removes one API. Feature 002 compares the two on real recordings; if 105B is worse, use `sarvam-translate:v1`.

**Cost:** roughly ₹3–4 for a 5-minute story, mostly speech to text at ₹0.59/min. The ₹100 free credit covers about 25 stories. The 105B price is introductory until the end of 2026, so recheck it.

**Privacy:** Sarvam keeps API data **indefinitely by default**. Zero retention is supported for Model APIs, at Settings → Workspace → Data policy, by the workspace owner only. It is not retroactive, so it must be set before any real recording is sent. If it breaks batch downloads, use 1 day.

## How a recording becomes a story

1. The member taps record, picks who is speaking, and confirms that everyone recorded has agreed.
2. The browser uploads audio straight to private storage through a signed URL. Audio is too large to pass through a Netlify request.
3. `advance(familyId)` moves the next story one step at a time:

```
uploading -> uploaded -> transcribing -> translating -> ready
                 (3 failed tries at one step) -> failed, with Try again
```

- **uploaded:** check the daily limits, then save a Saaras job ID and start the job.
- **transcribing:** check the job. When done, save the original text, speakers, times and detected language.
- **translating:** 105B translates a group of paragraphs at a time, then returns title, summary and events as JSON. Once a story is ready, `embeddinggemma-2` makes its paragraphs searchable, 20 at a time, without holding the story up.

Netlify stops ordinary requests after 30 seconds, so each step is kept short, and any open page of the family asks for the next one. If everyone leaves, the next member to open the app resumes from the last saved step. Each step claims the row for 60 seconds first, so two people cannot pay for the same step twice. The transcript is saved before the LLM runs, so an LLM failure never pays for transcription again.

**Accuracy rules**
- Every event must cite a transcript paragraph. Code drops any event citing one that does not exist.
- "Papa" means different people to different speakers, so the prompt includes the speaker and their relationships. Unmatched names stay as text and never create a person.
- Vague dates stay vague: "when I was ten" is stored as said, with a year only if the birth year is known.
- Stories publish automatically. Members can correct title, text, speakers, people and dates. Extra voices show as "Speaker 2" until someone names them.

## Data model

`supabase/setup.sql` holds the first group, `supabase/stories.sql` the stories, `supabase/questions.sql` the weekly questions, `supabase/chat.sql` the chat, `supabase/memories.sql` the timeline, search and leaving, `supabase/book.sql` the book, `supabase/own-language.sql` each person's question language, `supabase/written.sql` every recording told as a story, `supabase/retold.sql` only has them written again, `supabase/approve.sql` asking to join, and `supabase/guests.sql` trying it without signing in:

- `families` (name, language, and for a try-out when it ends and what was used), `trials` (what all guests used each day), `members` (user, family, linked person, question language once chosen), `invites` (token, expiry)
- `join_requests`: who asked to join and waits for a yes. Not a member until then, so no other rule lets them in. Members see it only through a function
- `people`: tree cards, separate from accounts, so babies, elders and late grandparents can exist without logging in
- `relationships`: `parent_of` or `partner_of`
- `questions` (family, week, question id from the fixed list, when asked, whether it is that week's current one), one current per family and week. The text lives in the code.
- `stories` (question, teller, recorder, consent time, language, title, summary, status, tries, claimed at)
- `segments` (voice label, person, start, end, original text, English text)
- `messages` (family, who sent it, when, and one of: words, a voice note, or a changed question). Ready stories are added to the chat when it is shown, not stored in it.
- `events` (title, date as spoken, place, segment), `usage` (seconds sent to Sarvam per family per day)
- `chapters` (one for each recording: whether its story is written, and whether it is left out of the book) and `chapter_lines` (each written part, and the spoken paragraphs it covers)

**Access:** every table carries `family_id`, and row-level security lets members read only their own family. Foreign keys include `family_id`, so rows cannot point across families. The same rules cover writes and the audio folder, so the website never holds the all-powerful Supabase key. Creating a family, asking to join and approving run as small database functions, because the person is not a member yet. Audio is private and served with signed URLs that expire.

## Files added later

```
lib/sarvam.ts         every Sarvam call (002, reused by 004)
lib/supabase.ts       database client for the signed-in person
lib/family.ts         getFamily(id): the same Family object the screens use today
lib/pipeline.ts       advance()
lib/tryout.ts         the sample, as a guest's own copy is saved
app/actions.ts        all writes
supabase/setup.sql    tables, access rules, functions
scripts/backup.ts     npm run backup, run on the owner's Mac
```

`getFamily` still returns the sample family for "Look around a sample family".

## Free hosting limits

- **Supabase:** no automatic backups; pauses after about a week without activity; 1 GB of files; 50 MB per file. Its built-in email reaches only your own Supabase team, so 003 connects a sender.
- **Netlify:** 300 credits a month. If they run out, the site pauses until the next month. Test locally and on previews; publish finished features only.

## Learned the hard way

- Next.js reuses an identical read within one page load. Writing and then reading the same thing back returns the old answer, so `open_week` returns what it saved.
- `router.refresh()` can restart something that is playing. `RecordPlayer` and `Scrapbook` keep what they opened with.
- `family.joined` is missing on the sample family. That is how the code tells sample from real.
- To the database a guest is signed in, like anyone else. A new rule that asks only "signed in?" lets guests in. `is_trial(family)` tells a try-out from a real family.
- A "too busy" reply from Sarvam (`Busy`) must never use up a try.
- The menu loads the other tabs once, when the app opens, and Next.js keeps them for 5 minutes, like any page already seen (`next.config.ts`). Every action that writes must call `revalidatePath("/", "layout")`, or a tab shows what was true before. This works only in a production build.
- A tab in the background shows the loading outline until someone looks at it. In a hidden test Chrome that looks like a stuck page.
- Days are counted in India time: `today()` in SQL.
- Supabase sends 8-digit codes. The app accepts 6 to 10.
- Send `cache-control: max-age=0` with uploads, or a deleted voice note can still play from a cache.
- `scripts/backup.ts` lists its tables by hand. Add new ones there, and grant them to `service_role` in the SQL, or the backup misses them.
- Sarvam 105B sometimes skips a line or copies the original back. `lib/sarvam.ts` checks and asks again.

## Build order

Features and their status are in [README.md](README.md). What each one covers:

- **003 families and sign-in:** email code (a link often opens in the mail app's own browser and loses the session), create a family, people and relationships, invites. Each person has one name shown to everyone.
- **004 recording to story:** upload, pipeline, Retry, corrections, delete, 20 recordings per family per day and a daily limit for the whole app (anyone can start a family), backup script, and a check on Netlify that a long recording finishes. The site is online since 26 Dec 2026.
- **005 weekly question:** the fixed list, one a week, created when the first person opens the app that week. Anyone can swap it. Questions translated once and saved in the code.
- **006 family chat:** live messages and voice notes.
- **007 timeline and search:** plus leaving, removing members, cancelling invites, deleting a family. The pilot starts after this.
- **008 year-end book:** one web book per person, only from their own stories, printable to PDF. No table of books.
- **010 told as a story:** Sarvam retells each run of the teller's paragraphs (`chapter_lines`), checked in `lib/chapters.ts`. The scrapbook and the book show it. Listen and search keep the words as spoken.

## Verification

- **Privacy:** two test families; a member of A cannot read B's rows, open B's audio or write to B, tried directly against the database. Repeat after 004, 006, 007 and 008.
- **Failure:** stop processing at each step; the story finishes later with no duplicate segments or second transcription job.
- **Real phones:** record and play on one iPhone and one Android, including a lost connection during upload.
- **Before the pilot:** the full journey with two people, and a restore from a backup.
