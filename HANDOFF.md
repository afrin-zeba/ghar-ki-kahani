# Handoff: build 005 and 006

Written 27 Dec 2026, for the person taking over and their Claude. Read this first, then carry on from "Where things stand". It holds everything decided so far that the code and specs do not already say.

**"The owner"** below is the person who started the project. They decide what gets built, own the live accounts, and approve specs.

## Where things stand

| # | Feature | State |
|---|---|---|
| 001 | UI | Done, approved and **frozen** |
| 002 | Sarvam test script | Works on computer voices. Real family recordings: the owner said **not yet** |
| 003 | Families and sign-in | Live |
| 004 | Recording to story | Live. First real story saved |
| **005** | **Weekly question** | **Built, not live. Needs the translations read and the SQL step** |
| **006** | **Family chat** | **Built, not live. Needs the owner's look, the SQL step and real phones** |
| 007, 008 | Timeline and search, year-end book | No spec. Not part of this handoff |

- Live site: https://ghar-ki-kahani.netlify.app. Code: https://github.com/afrin-zeba/ghar-ki-kahani, branch `main`.
- The owner approved both specs on 27 Dec 2026, including the owner decisions listed in each. If building shows one must change, ask the owner first.
- 005 and 006 are both built on the branch `feature/spec005`. What is still open is in each spec under "Checked so far".

**What it is:** one question a week for a family living apart. Someone answers by voice in their own language, and it becomes a story the family can hear and read. It is also the owner's entry for Sarvam's year-end hackathon. Ask the owner for the deadline; it decides what matters most.

## Start here

Needs a Mac or Linux machine, Node 22.18 or newer, and Chrome for the browser tests.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 and choose "Look around a sample family". That works with no keys.

**You can build and test nearly everything without any account,** using the pretend services in "Testing" below. To try it for real, use **your own** accounts, never the live ones, because the live database holds real families:

1. Your own free Supabase project. Follow "Before building" in [specs/003-families/spec.md](specs/003-families/spec.md).
2. In its SQL editor, run `supabase/setup.sql`, then `supabase/stories.sql`, then `supabase/questions.sql`, then `supabase/chat.sql`, then `supabase/privacy-test.sql`. All 64 lines must say PASS.
3. Your own Sarvam key. Set **No retention** first, under Settings > Workspace > Data policy.
4. Copy `.env.example` to `.env.local` and fill it in yourself. Never paste a key into a chat, and never commit it.

Supabase's built-in email reaches only people in your own Supabase team and allows very few an hour, so connect a sender as 003 describes.

## How we work

[AGENTS.md](AGENTS.md) has the rules and loads by itself. What matters most:

1. **Spec, approval, build, check, tick.** If building proves the spec wrong, change the spec in the same work and say so.
2. **Ponytail for all code:** the smallest complete change. The skill is in `.claude/skills/ponytail`, so it comes with the repo.
3. **Next.js 16 is newer than most training data.** Read the guide in `node_modules/next/dist/docs/` before using an API.
4. **Ask first** before adding a dependency, sending a real recording anywhere, or committing, pushing or deploying.
5. **A box is ticked only when it works on the real services,** not on the pretend ones. Say plainly what was not tested.
6. Specs, the table in `specs/README.md`, `specs/architecture.md` and the README's feature table are updated with the build.

**Pushing to `main` changes the live site at once.** So work on a branch and open a pull request. For each feature the order is: the owner runs the new SQL file on the live database, then the privacy test, and only then is it merged. Merged first, family pages break.

## Decisions already made

Do not reopen these without the owner.

**Look**
- Realistic, smooth and immersive. Two earlier versions were rejected: a flat photo wall ("pretty basic") and a hand-drawn cartoon room ("kiddish").
- Existing screens keep their look and layout. Anything new, such as 006's microphone button, is shown to the owner before it is called done.
- **People are never drawn.** Each person is a record with two label colours, so the app suits any religion. The scrapbook holds words only.
- Question pictures are matchbox labels: a realistic lit object, printed in dots.
- Questions suit anyone, whatever their age, faith, income or schooling, and never name one relative.
- Words on screen are plain and short, because grandparents read them.

**Product**
- A fixed list of 13 questions. No questions written by AI. Anyone in the family can swap.
- Anyone can sign up. The daily limits exist because of that.
- No reminders until the pilot shows they are needed.
- Never invent: an event must point to a paragraph that was really said.

**Technical**
- Free plans throughout: Netlify and Supabase. No scheduled jobs. Work moves forward while someone has the app open.
- **The database enforces privacy and limits.** Every write, apart from editing or removing a person, goes through a database function. The website never holds Supabase's secret key.
- Every Supabase call happens on the server. Only audio goes straight between the browser and storage, through links that expire.
- Days are counted in India time: `today()` in SQL.

## How the code fits together

Read [specs/architecture.md](specs/architecture.md), then these:

| File | What it does |
|---|---|
| `lib/family.ts` | `getFamily(id)` returns one `Family` object, sample or real. Every screen uses it |
| `app/actions.ts` | Every write. `REFUSED` turns the database's refusals into words |
| `supabase/*.sql` | Tables, access rules and functions. Files already run on the live database: **never edit them, add a new file** |
| `lib/pipeline.ts`, `components/Working.tsx`, `app/f/[familyId]/next` | How an open page moves a story along |
| `components/Week.tsx`, `lib/questions.ts` | This week's question. Only the sample family's swaps live in the page's memory |
| `components/Chat.tsx` | The chat screen. `openChat` in `lib/family.ts` loads it. Only the sample's messages live in the page's memory |
| `components/Recorder.tsx` | Recording a story. The microphone (`useMic.ts`) and `upload.ts` are shared with chat |
| `components/useSend.ts` | Keeps typed text when sending fails |

`family.joined` is missing on the sample family. That is how the code tells sample from real.

## Traps in 005

1. **`WeekProvider` copies the questions into state once.** After a real swap or a refresh it would keep showing the old ones. Real families must follow what the server sends; only the sample keeps its state.
2. **`Recorder` looks the question up in the current list on every render.** After a swap, an unanswered question leaves that list, and the recording silently moves to the new question. Fix the question when the page opens (A5).
3. `startStory` in `app/actions.ts` accepts any question on the fixed list. Keep that, or a recording started before a swap is refused.
4. `getFamily` builds the question list from stories, with the comment "005 saves the family's own week". Replace that part. Stories told before 005 must stay on the line (A10).
5. The question page and `QuestionView` must also open a question that is no longer on the line, for old links.
6. `families.language` holds English names such as "Tamil", from the list in `components/Start.tsx`.
7. `getFamily` runs on every page and is a read. Opening the week writes to the database, so make it safe when two people arrive together (A2), and do nothing when the week already exists.
8. Sarvam 105B sometimes skips a line or returns the original untranslated. `lib/sarvam.ts` already checks and asks again. Reuse that, and check that every translation is in the right script.
9. Translating sends only the 13 questions and costs very little. Run it once with your own key and commit the result.

## Traps in 006

1. **006 replaces 005's swap function.** Write the 005 one so that adding a chat line to it is easy, but do not add chat to 005.
2. A new storage folder needs its own rules, like the three `storage.objects` policies in `stories.sql`. Copy how `may_touch_audio` works.
3. `Message.time` is ready-made text from the server. Showing the reader's own time zone has to happen in the browser, without a mismatch when the page loads.
4. `Chat` scrolls to the bottom whenever the messages change. That would interrupt someone reading older ones (A9).
5. `getFamily` serves every page. Loading the chat there would slow all of them.
6. `router.refresh()` can restart something that is playing. `RecordPlayer` had this problem and now freezes its props when it opens. Voice notes need the same care.
7. Send `cache-control: max-age=0` with uploads, or a deleted note can still be played from a cache.
8. `scripts/backup.ts` lists its tables by hand. Add the new ones there, and grant them to `service_role` in the SQL, or the backup misses them.

## Testing

```bash
npm run check
```

That runs types, tests and the build. The tools in `scripts/journeys/` go further. They need no accounts: a throwaway Postgres runs the real SQL files, beside a pretend Supabase and a pretend Sarvam. Set them up once:

```bash
npm install --prefix scripts/journeys
```

| Command | What it proves |
|---|---|
| `node scripts/journeys/db.mjs` | The privacy test, then again with protections off, when it must fail |
| `node scripts/journeys/families.mjs` | Sign-in, tree and invites, with several people in a hidden Chrome |
| `node scripts/journeys/stories.mjs 1` and `… 2` | Recording, failures, limits, corrections. The halves can run side by side |
| `node scripts/journeys/questions.mjs` | The weekly question: weeks passing, swaps, a swap during a recording, languages |
| `node scripts/journeys/chat.mjs` | The chat: messages, voice notes, lost connections, limits, long chats, time zones |
| `node scripts/journeys/backup.mjs` | The backup, whole and with recordings missing |

- Before the browser journeys, and after every code change, run `npm run build --prefix scripts/journeys`. A plain build without a `.env.local` fixes the sign-in page as "resting", and the journeys then stop. They print `ok` or `FAIL` a line and end with "all good". Pictures go to `private/journeys/`. Each takes about a minute.
- Chrome somewhere else? Set `CHROME` to its path.
- **For each feature:** load the new SQL file in `db.mjs`, add its lines to `supabase/privacy-test.sql`, and write a journey for its acceptance criteria. Copy the top of `stories.mjs`.
- `fake.mjs` knows only what the app uses today: `eq.`, `lt.` and `gte.` filters, one `order`, and the `stories` and `notes` audio folders. `POST /sql` runs any query, and `/mode?m=` makes a service fail on purpose; the modes are in the file.
- The pretend services are not proof of the real ones. Real email, storage and Sarvam behaviour still need a real try.

## Learned the hard way

- Next.js reuses an identical read within one page load. Writing and then reading the same thing back returns the old answer, so `open_week` returns what it saved.
- Supabase sends 8-digit codes. The app accepts 6 to 10.
- Netlify stops a request after 30 seconds. Each server step makes one kind of Sarvam call, saves, and ends.
- Netlify's free plan has 300 credits a month, and publishing uses them. If they run out the site pauses. Test locally and publish finished features only.
- Supabase pauses a free project after about a week without use.
- When giving the owner a SQL file to run, say exactly what to copy and where to paste it. A terminal command once ended up in the SQL editor.

## Still unproven

These belong to 003 and 004. The owner knows, and chose to move on.

- A recording made on the live site, which also proves the Sarvam key in Netlify
- Real iPhone and Android, and a 20-minute recording
- How well elders' real speech is understood. **This is the project's biggest risk**
- A second person joining by invite link on the live site
- The backup on real data, and using every screen by keyboard only

## What only the owner can do

- Approve changes to the specs, and give access to the repo
- Run SQL on the live database, and change settings in Supabase, Netlify and Sarvam
- Decide when a branch is merged and goes live
- Say yes before any real family recording is used for testing

## First steps

1. Read `specs/product.md`, `specs/architecture.md`, the [004](specs/004-recording-to-story/spec.md), [005](specs/005-weekly-question/spec.md) and [006](specs/006-family-chat/spec.md) specs.
2. Set up the tools under "Testing".
3. Run `npm run check` and the journeys, so you know everything passes before you change it.
4. Make a branch, build 005, check every criterion, and hand the owner the SQL step and the pull request.
5. Then 006, the same way.
