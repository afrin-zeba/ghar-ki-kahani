# Architecture

Agreed direction. Only the UI exists so far.

## Tech stack

| Need | Choice | Why |
|---|---|---|
| Website and server | Next.js (App Router, TypeScript) on Vercel | One codebase, no separate backend |
| Database, sign-in, audio files | Supabase, Mumbai region | Postgres, auth, private storage and vector search in one place |
| Background work and weekly schedule | Supabase `pg_cron` calling one route | No queue service |
| Styling and animation | CSS Modules and CSS animation; Three.js for the photo line and record player | Real light, bending paper and shadows need 3D. Loaded only on those screens. |
| AI | Sarvam only | See below |

Dependencies: `next`, `react`, `react-dom`, `three`, `@supabase/supabase-js`, `@supabase/ssr`, `sarvamai`, `zod`. Tests use Node's built-in runner.

## Sarvam: what the docs say today (25 Dec 2026)

| Job | Model | Facts that shape the design |
|---|---|---|
| Speech to text | `saaras:v4`, batch API | Speaker labels exist **only in batch**, and the normal API stops at 30 seconds. So every recording uses batch, with `language_code: "unknown"` for auto-detection. |
| Extraction, translation, questions, chapters | `sarvam-105b` at `/v2/chat/completions` | Supports JSON schema output. Output may be capped at 4,096 tokens on the lowest plan, so long transcripts are translated in chunks. |
| Memory search | `embeddinggemma-2` at `/v2/embeddings` | 768 dimensions. Needs task prefixes on queries and documents. Indian-language quality is unpublished, so we test it. |
| Reading questions aloud | `bulbul:v4-flash` | 11 languages, 2,500 characters. For other languages, show text only. |

**Change from your list:** Sarvam 105B does the English translation instead of Mayura / Sarvam Translate. It costs far less (₹25 per million output tokens against ₹2 per 1,000 characters), handles casual speech, and removes one API. Feature 002 compares the two on real recordings; if 105B is worse, use `sarvam-translate:v1`.

**Cost:** roughly ₹3–4 for a 5-minute story, mostly speech to text at ₹0.59/min. The ₹100 free credit covers about 25 stories. The 105B price is introductory until the end of 2026, so recheck it.

**Privacy:** Sarvam keeps API data **indefinitely by default**. Set the workspace to zero retention before any real recording. If that breaks batch downloads, use 1 day.

## How a recording becomes a story

1. The member taps record, picks who is speaking, and confirms that everyone recorded has agreed.
2. The browser uploads audio straight to private storage through a signed URL. Vercel's request size limit is too small for audio.
3. `advance(storyId)` moves the story one step at a time:

```
uploading -> uploaded -> transcribing -> transcribed -> ready
                 (any step, after 3 failed attempts) -> failed, with Retry
```

- **uploaded:** start the Saaras batch job and save its job ID.
- **transcribing:** check the job. When done, save the original text, speakers, times and detected language.
- **transcribed:** 105B translates each paragraph to English, then returns title, summary, events, places and people as JSON. Embed each paragraph and mark the story ready.

`pg_cron` calls `/api/tick` every minute when work is pending. Each step claims the row first, so two runs cannot process it twice. The transcript is saved before the LLM runs, so an LLM failure never pays for transcription again. No webhook: polling is one mechanism and also works on localhost.

**Accuracy rules**
- Every event must cite a transcript paragraph. Code drops any event citing one that does not exist.
- "Papa" means different people to different speakers, so the prompt includes the speaker and their relationships. Unmatched names stay as text and never create a person.
- Vague dates stay vague: "when I was ten" is stored as said, with a year only if the birth year is known.
- Stories publish automatically. Members can correct title, text, speakers, people and dates. Extra voices show as "Speaker 2" until someone names them.

## Data model

One migration, `supabase/migrations/0001_init.sql`:

- `families` (name, language), `members` (user, family, role, linked person), `invites` (token, expiry)
- `people`: tree cards, separate from accounts, so babies, elders and late grandparents can exist without logging in
- `relationships`: `parent_of` or `partner_of`
- `questions` (family, week, text, English text, audio, about which person), unique per family and week
- `stories` (question, recorder, audio, consent time, language, title, summary, photo, status, attempts)
- `segments` (speaker label, start, end, original text, English text, embedding)
- `story_speakers`, `story_people`, `events` (title, year, date as spoken, place, segment)

**Access:** every table carries `family_id`, and row-level security lets members read only their own family. Foreign keys include `family_id`, so rows cannot point across families. All writes go through server actions that call `requireMember(familyId)` first. Audio and photos are private and served with short-lived signed URLs.

## Files added later

```
app/api/tick/route.ts      scheduled work, protected by a secret
app/actions.ts             all writes, each with a membership check
lib/sarvam.ts              every Sarvam call
lib/pipeline.ts            advance()
lib/questions.ts           question corpus and weekly pick
supabase/migrations/0001_init.sql
```

## Build order after the UI

Each feature gets its own spec first. Screens already exist by then, so these features connect them to real data.

**002: prove Sarvam on real voices.** `scripts/spike.ts` runs 3–4 real family clips (Hinglish, a regional language, two speakers, one from an iPhone and one from Android) through the whole chain. Check:
- transcript, speaker label and translation quality
- phone audio formats are accepted. Prefer `audio/mp4` when recording, fall back to `webm`; confirm playback and seeking on both phones
- a Hindi or Hinglish search finds an English passage. If not, translate the query first
- zero retention still allows batch downloads

Stop and rethink if transcripts of elders' speech are poor, because everything depends on them.

**003: family and tree.** Project setup, migration, sign-in, create family, invite link, "which person are you?", add and edit people, animated tree. Sign-in emails a 6-digit code instead of a link, because links often open in the mail app's own browser and lose the session.

**004: record to story.** Recorder, upload, pipeline, story page and corrections. The recorder keeps the screen awake, stops at 20 minutes, and keeps audio with Retry and Save to phone buttons if upload fails.

**005: weekly question.** About 60 corpus questions. Each week 105B picks an unused one and adapts it to a person and earlier stories, in the family's language. If the LLM fails, use the next corpus question unchanged. Bulbul reads it once and the audio is saved.

**006: timeline, search, "Start here".** Then invite the pilot families.

**007: the book.** One web book per person: 105B writes short chapters from their stories, Bulbul reads the intros, and the original recording is the main voice. Print styles give a PDF. Build it once families have enough stories.

**Ready before the first outside family joins (end of feature 006):**
- Delete a story (audio, text, embeddings) or a whole family; owners can remove members and cancel invites
- `npm run backup` copies the database and audio files, since Supabase database backups do not include stored files
- Daily recording limit per family, so a bug or misuse cannot drain credits

## What I need from you later (nothing for the UI step)

1. Sarvam API key, with data retention set to zero
2. Supabase project in Mumbai. A paid plan is safer for the pilot; confirm current free-tier pausing and backup limits
3. Vercel account
4. An email sender for sign-in codes. A Gmail app password in Supabase's SMTP settings is enough for a pilot
5. 3–4 real family recordings, with permission

You put the keys in `.env.local` yourself; I will provide `.env.example`.

## Verification for later phases

- **Unit tests (`node --test`):** dropping events with bad citations, transcript chunking, weekly question created only once
- **Privacy test:** two test families; a member of A cannot read B's rows, open B's audio, or write to B through any server action
- **Failure test:** kill processing at each step, run `/api/tick`, and confirm the story finishes with no duplicate segments or second transcription job
- **End to end in the browser:** create family, invite a second account, record, see the story on the tree, play from a paragraph, correct a name, search for it, delete it, and confirm the audio is gone
- **Real phones:** record and play on one iPhone and one Android, including a lost connection during upload
