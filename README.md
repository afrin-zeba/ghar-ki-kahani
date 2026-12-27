# Ghar Ki Kahani

One question a week. Your family's stories, kept in their own voices.

Families living apart repeat the same small talk while their parents' and grandparents' stories go unheard. Ghar Ki Kahani gives the family one question a week. Anyone answers by voice, in their own language, and the recording becomes a story the whole family can hear and read.

![The home page, with a printed matchbox label of a radio](docs/screenshots/home.jpg)

> **Status:** early. Families can sign in, build their tree and invite each other. A recording becomes a saved story in its own language and in English. Transcription has been tested only on computer voices so far. Each family gets its own question every week. The family chat saves messages and voice notes.

## Features

| Feature | Screens | Working for real families |
|---|---|---|
| A question every week, which anyone in the family can swap | Ready | Built, in 12 languages; 10 are machine translations nobody has checked yet |
| Recording by voice, once everyone has agreed to it | Ready | Built |
| Stories in the original language and in English, always linked to the voice | Ready | Built, tested on computer voices |
| Sign-in by email code, and invites by link | Ready | Built |
| A family tree, including people who will never sign in | Ready | Built |
| Family chat with voice notes | Ready | Built, not yet tried on real phones |
| Timeline, and search by meaning | Planned | Planned |
| A digital book of stories at the end of the year | Planned | Planned |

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

The same story in English, as a scrapbook with turning pages.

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

The sample family needs no keys. For sign-in, create a [Supabase](https://supabase.com) project, copy `.env.example` to `.env.local`, fill in the two Supabase lines, and follow the setup steps in [specs/003-families/spec.md](specs/003-families/spec.md).

To try the Sarvam test on the computer-voice samples, add a [Sarvam](https://www.sarvam.ai) key to `.env.local` and run:

```bash
node --env-file=.env.local scripts/sarvam-test.ts
```

It costs a rupee or two and writes `private/results.html`.

## Built with

Next.js, React, TypeScript and Three.js. Sarvam AI for speech, translation and search. Supabase for accounts and the database, Netlify for hosting.

## How it is built

Each feature gets a written spec before any code. See [specs/README.md](specs/README.md) for what is built and what comes next, and [specs/product.md](specs/product.md) for the thinking behind it.

The Saxena family, their stories and their voices are fictional.
