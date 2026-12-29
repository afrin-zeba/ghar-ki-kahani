# Ghar Ki Kahani

One question a week. Your family's stories, kept in their own voices.

Families living apart repeat the same small talk while their parents' and grandparents' stories go unheard. Ghar Ki Kahani gives the family one question a week. Anyone answers by voice, in their own language, and the recording becomes a story the whole family can hear and read.

![The home page, with a printed matchbox label of a radio](docs/screenshots/home.jpg)

> **Status:** early. Families can sign in, build their tree and invite each other. A recording becomes a saved story in its own language and in English. Transcription has been tested only on computer voices so far. Each family gets its own question every week. The family chat saves messages and voice notes.

## Features

| Feature | What it does |
|---|---|
| **A question every week** | The family gets one new question a week, such as "Tell us about your first salary". Each person reads it in the language they choose, from 12. Anyone can swap it for another. |
| **Answer by voice** | Pick who is speaking, confirm that everyone agreed to be recorded, and talk for up to 20 minutes. You can also add an audio file you already have. |
| **Stories to hear and read** | Each recording is written down in the language it was spoken in and translated into English. Listen to the voice with its words beside it, or read it as a story in a scrapbook. |
| **Corrections** | The family can correct a story's title, words, speakers, dates and places. |
| **Family tree** | Add everyone, including babies, elders who will never sign in, and those who have passed. Open a person to find their stories. |
| **Try it first** | A sample family of your own for a day, without signing in: one recording and a little of every feature. |
| **Private by invitation** | Sign in with a code sent by email, with no password. Relatives ask to join through an invite link, and someone in the family approves them. Only members can see the family's stories. |
| **Family chat** | One place for messages, voice notes, new stories and the week's question. |
| **Timeline** | First jobs, weddings and journeys mentioned in the stories, in order of when they happened. |
| **Search by meaning** | Describe what you remember, such as "the time we moved house". It finds the moment even if those words were never said. |
| **A book for each person** | Someone's stories gathered in one book, to read, hear, print or save as a PDF. |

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

You need [Node.js](https://nodejs.org) 22.18 or newer.

### Try the sample family

No accounts or keys needed.

1. Clone this repository and open its folder in a terminal.
2. Install the packages:
   ```bash
   npm install
   ```
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) and choose **Look around a sample family**.

### Set it up for your own family

You need your own [Supabase](https://supabase.com) and [Sarvam AI](https://www.sarvam.ai) accounts, and an email account to send the sign-in codes from.

1. **Create the database.** Make a new Supabase project.
2. **Set up sign-in emails.** In Supabase, connect your email account as the sender. Then change the **Magic link or OTP** and **Confirm sign up** templates to show the code `{{ .Token }}` instead of a link.
3. **Create the tables.** In Supabase's SQL editor, run these files from [`supabase/`](supabase), one at a time and in this order:
   1. `setup.sql`
   2. `stories.sql`
   3. `questions.sql`
   4. `chat.sql`
   5. `memories.sql`
   6. `book.sql`
   7. `own-language.sql`
   8. `written.sql`
   9. `approve.sql`
   10. `guests.sql`

   A new project does not need `retold.sql` or `cleaner.sql`. They only rewrite stories saved by older versions.
4. **Check that families are private.** Run `privacy-test.sql` the same way. Every line must say PASS.
5. **Let people try it without signing in** (optional). In Supabase, turn on **Anonymous sign-ins** in the Auth settings, and raise their limit to 60 an hour under Authentication > Rate Limits. Left off, the button says that trying it out is not available.
6. **Protect your recordings.** In Sarvam, choose **No retention** under Settings > Workspace > Data policy. Do this before recording anything, because it does not apply to what was sent earlier.
7. **Add your keys.** Copy the example file, then fill in the three values below. Never commit this file.
   ```bash
   cp .env.example .env.local
   ```

   | Setting | Where to find it |
   |---|---|
   | `SUPABASE_URL` | Your Supabase project's URL |
   | `SUPABASE_PUBLISHABLE_KEY` | Supabase, Project Settings > API Keys. Starts with `sb_publishable_` |
   | `SARVAM_API_KEY` | Your Sarvam dashboard |

   Leave `SUPABASE_SECRET_KEY` empty. Only `npm run backup` uses it, and it must never go on a website host.
8. **Start the app** with `npm run dev`, open [http://localhost:3000](http://localhost:3000) and create your family.

To put it online, add the same three settings to your host, such as Netlify, before you deploy.

### Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app on your computer |
| `npm run check` | Checks types, runs the tests and builds the app |
| `npm run backup` | Saves a copy of every family's data and recordings to `private/backup/`. Needs `SUPABASE_SECRET_KEY` |
| `node --env-file=.env.local scripts/sarvam-test.ts` | Tries Sarvam on computer-voice samples and writes `private/results.html`. Costs a rupee or two |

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
| `node scripts/journeys/tryout.mjs 1` and `… 2` | Trying it without signing in and its limits, and waiting when Sarvam is too busy |
| `node scripts/journeys/backup.mjs` | The backup, whole and with recordings missing |

- Before the browser journeys, and after every code change, run `npm run build --prefix scripts/journeys`. A plain build without a `.env.local` fixes the sign-in page as "resting", and the journeys then stop. They print `ok` or `FAIL` a line and end with "all good". Pictures go to `private/journeys/`. Each takes about a minute.
- Chrome somewhere else? Set `CHROME` to its path.
- **For each feature:** load the new SQL file in `db.mjs`, add its lines to `supabase/privacy-test.sql`, and write a journey for its acceptance criteria. Copy the top of `stories.mjs`.
- `fake.mjs` knows only what the app uses today: `eq.`, `lt.` and `gte.` filters, one `order`, and the `stories` and `notes` audio folders. `POST /sql` runs any query, and `/mode?m=` makes a service fail on purpose; the modes are in the file.
- The pretend services are not proof of the real ones. Real email, storage and Sarvam behaviour still need a real try.

## Built with

- **App:** Next.js, React and TypeScript, with Three.js for the photo line and the record player
- **Accounts, database and recordings:** Supabase
- **Hosting:** Netlify
- **Speech and language:** Sarvam AI

### What Sarvam AI does

| Sarvam product | Model | What we use it for |
|---|---|---|
| Speech to text (batch) | `saaras:v4` | Writes down each recording, detects the language, and separates the speakers. We send the family's names with it, so they are spelled correctly more often. |
| Chat completions | `sarvam-105b` | Translates each recording, and what you type in search, into English. Writes each story's title and summary, finds the moments for the timeline, and tells it as a story. We also used it to translate the weekly questions. |
| Embeddings | `embeddinggemma-2` | Powers search by meaning, by matching what you type to the parts of stories closest to it. |

All of these calls are in [lib/sarvam.ts](lib/sarvam.ts) and run on the server, so the key never reaches the browser.

## How it is built

Each feature gets a written spec before any code. See [specs/README.md](specs/README.md) for what is built and what comes next, and [specs/product.md](specs/product.md) for the thinking behind it.

The Saxena family, their stories and their voices are fictional.
