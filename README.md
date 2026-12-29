# Ghar Ki Kahani

One question a week. Your family's stories, kept in their own voices.

Families living apart repeat the same small talk while their parents' and grandparents' stories go unheard. Ghar Ki Kahani gives the family one question a week. Anyone answers by voice, in their own language, and the recording becomes a story the whole family can hear and read.

![The home page, with a printed matchbox label of a radio](docs/screenshots/home.jpg)

> **Status:** early. Families can sign in, build their tree and invite each other. A recording becomes a saved story in its own language and in English. Transcription has been tested only on computer voices so far. Each family gets its own question every week. The family chat saves messages and voice notes.

## Features

| Feature | Screens | Working for real families |
|---|---|---|
| A question every week, which anyone in the family can swap | Ready | Built, in 12 languages, each person in their own; 10 are machine translations nobody has checked yet |
| Recording by voice, once everyone has agreed to it | Ready | Built |
| Stories in the original language and in English, always linked to the voice | Ready | Built, tested on computer voices |
| Sign-in by email code, and invites by link | Ready | Built |
| A family tree, including people who will never sign in | Ready | Built |
| Family chat with voice notes | Ready | Built, not yet tried on real phones |
| Timeline, and search by meaning | Ready | Built, not live yet |
| A digital book of each person's stories, to read, hear and print | Ready | Built, not live yet |

## The pages

### Stories

Each week's question hangs on a line as a matchbox label. Move along the line, or switch to a plain list.

![Matchbox labels pegged to a line, with The First Salary in the middle](docs/screenshots/photo-line.jpg)

### A question and its answers

Everyone's answers to one question, each to read or listen to.

![The Day You Met, with answers from Dadi and Arjun](docs/screenshots/question.jpg)

### Listen

Put the record on and hear the story in the person's own voice, with their words beside it.

![A record player with the story's Hindi text beside it](docs/screenshots/record-player.jpg)

### Read

What was said, told as a story in English, in a scrapbook with turning pages.

![An open scrapbook showing the question, the place and year, and the story's title](docs/screenshots/scrapbook.jpg)

### Family

The family tree. Each person is a record; open one to find their stories.

![A family tree of pegged cards, each with a record](docs/screenshots/tree.jpg)

![Dadi's own page with her stories](docs/screenshots/person.jpg)

### Record

Choose who is speaking, confirm that everyone agreed, and record.

![The recording page, asking who is speaking](docs/screenshots/record.jpg)

### Chat

The week's question stays at the top. Talk, voice notes and new stories sit below it.

![A family chat with a voice note and messages](docs/screenshots/chat.jpg)

### Start a family

Sign in with a code, name the family, add people and invite them.

![The step that gives a link to send to the family](docs/screenshots/start.jpg)

### On a phone

<img src="docs/screenshots/phone-photo-line.jpg" width="280" alt="The stories line on a phone"> <img src="docs/screenshots/phone-chat.jpg" width="280" alt="The family chat on a phone">

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev     # http://localhost:3000, then "Look around a sample family"
npm run check   # types, tests, build
```

The sample family needs no keys. For real families, use your own accounts:

1. Create a [Supabase](https://supabase.com) project and follow "Before building" in [specs/003-family-sign-in.md](specs/003-family-sign-in.md).
2. In its SQL editor, run these files from `supabase/`, one at a time and in this order: `setup`, `stories`, `questions`, `chat`, `memories`, `book`, `own-language`, `written`, `retold`. Then run `privacy-test`. All 107 lines must say PASS.
3. Get a [Sarvam](https://www.sarvam.ai) key. Set **No retention** first, under Settings > Workspace > Data policy.
4. Copy `.env.example` to `.env.local` and fill it in yourself. Never commit it.

To try the Sarvam test on the computer-voice samples, run:

```bash
node --env-file=.env.local scripts/sarvam-test.ts
```

It costs a rupee or two and writes `private/results.html`.

## Test it in a browser

`npm run check` runs types, tests and the build. The tools in `scripts/journeys/` go further, and need Chrome but no accounts: a throwaway Postgres runs the real SQL files, beside a pretend Supabase and a pretend Sarvam. Set them up once:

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
| `node scripts/journeys/memories.mjs` | Timeline, search, and leaving or deleting a family |
| `node scripts/journeys/book.mjs` | Stories and the book: writing, stopping halfway, refusals, limits, and PDFs in every language. Add `1` or `2` to run half |
| `node scripts/journeys/language.mjs` | Two people in one family, each with their own question language |
| `node scripts/journeys/feedback.mjs` | Tabs, the record button, both parents, asking to join and approving |
| `node scripts/journeys/backup.mjs` | The backup, whole and with recordings missing |

- Before the browser journeys, and after every code change, run `npm run build --prefix scripts/journeys`. A plain build without a `.env.local` fixes the sign-in page as "resting", and the journeys then stop. They print `ok` or `FAIL` a line and end with "all good". Pictures go to `private/journeys/`. Each takes about a minute.
- Chrome somewhere else? Set `CHROME` to its path.
- **For each feature:** load the new SQL file in `db.mjs`, add its lines to `supabase/privacy-test.sql`, and write a journey for its acceptance criteria. Copy the top of `stories.mjs`.
- `fake.mjs` knows only what the app uses today: `eq.`, `lt.` and `gte.` filters, one `order`, and the `stories` and `notes` audio folders. `POST /sql` runs any query, and `/mode?m=` makes a service fail on purpose; the modes are in the file.
- The pretend services are not proof of the real ones. Real email, storage and Sarvam behaviour still need a real try.

## Built with

Next.js, React, TypeScript and Three.js. Sarvam AI for speech, translation and search. Supabase for accounts and the database, Netlify for hosting.

## How it is built

Each feature gets a written spec before any code. See [specs/README.md](specs/README.md) for what is built and what comes next, and [specs/product.md](specs/product.md) for the thinking behind it.

The Saxena family, their stories and their voices are fictional.
