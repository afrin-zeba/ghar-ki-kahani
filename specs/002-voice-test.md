# 002: prove Sarvam on real voices

**Purpose:** Tests whether Sarvam understands elders' real voices before we rely on it.

Before building on Sarvam, find out whether it understands this family's elders. Nothing changes in the app. The result is a page the owner can listen to and judge.

## What the owner does

1. Creates a Sarvam workspace and an API key, and puts the key in `.env.local`.
2. As workspace owner, sets **Settings → Workspace → Data policy → No retention**, and confirms it here in chat. This is not retroactive, so it comes before any real recording.
3. Puts 3 or 4 recordings in `private/recordings/`, each 1 to 5 minutes, with the permission of everyone speaking. Together they should cover Hinglish, a regional language, two people talking, an iPhone and an Android.
4. Says yes in chat before those recordings are sent to Sarvam.
5. Listens and judges the results page.

## What gets built

- `lib/sarvam.ts`: transcribe, translate, title and summary with events, embed. Feature 004 reuses it.
- `scripts/sarvam-test.ts`: runs every file in a folder through those calls and writes `private/results.html`: a player, then each paragraph with speaker, time, original text and English side by side, then title, summary, events, time taken and cost.
- No new dependency. Sarvam's own package was tried and removed: plain requests do the same, and its upload reads only files on disk, which a website does not have.
- Optional files in the recordings folder: `names.txt` (names and places to spell right) and `searches.txt` (searches for A8), one per line.

## Rules

- The first run uses only the computer-voice samples in `public/sample/`. It proves the key, the calls and zero retention before a real voice is sent.
- `private/` is ignored by git. Recordings, transcripts and results never enter the repo, chat or any service other than Sarvam.
- The key is read on this Mac only and never printed.
- An event must point to a paragraph that exists, or it is dropped and counted on the page.

## Acceptance criteria

- [x] A1. With no retention set, a sample goes all the way through, including the download. If it fails, repeat with 1 day and record that here
- [ ] A2. iPhone, Android and WhatsApp files are accepted as they are
- [ ] A3. The language is detected correctly in every recording
- [ ] A4. The owner can follow each story from the original text alone, and marks wrong words that change the meaning
- [ ] A5. The owner finds no English paragraph that says something the speaker did not
- [ ] A6. In the two-person recording, most paragraphs have the right speaker
- [ ] A7. Every event shown was really said; vague dates stay vague
- [ ] A8. For each recording, one English and one Hindi or Hinglish search finds the right paragraph in the top three
- [ ] A9. Time and cost per recording are written here

**Compare once:** Sarvam 105B against `sarvam-translate:v1` on the same paragraphs, side by side. Keep the better one. So far 105B: see below.

## Run 1: computer-voice samples, 26 Dec 2026

Nine files, 10 to 18 seconds each, eight Hindi and one English, all one clear synthetic voice. **This proves the plumbing, not that elders are understood.** Only A1 is ticked; the rest wait for real recordings.

- **All nine went through**, including the download. The owner then confirmed No retention is set (their word; the code cannot read the setting), and a fresh sample still went all the way through, including the download.
- **Language** right in all nine. **Words** nearly all right against the known scripts; most differences were spelling (बाग़/बाग). One changed the meaning: "बच्चा" (child) was heard as "बचा".
- **Time:** about 8 seconds each. **Cost:** about ₹1.28 before tax for 2.1 minutes of speech, by the published prices, leaving out search and the comparison.
- **Searches:** the five that have an answer in the samples, two of them Hinglish, found it first.
- **105B beat `sarvam-translate:v1`**, which turned "pretending to sleep" into "a gold digger" and "looked blurry" into "mistook her for a ghost".

What had to change, and 004 must keep:

- Sarvam returns one block per speaker, often a whole story. Word times are used to cut it into paragraphs.
- Strict JSON schemas made 105B merge paragraphs, drop sentences and copy the Hindi back. Plain JSON mode is better but still does it sometimes, so every reply is checked and asked for again, up to three times. After that: 45 of 45 translations and 45 of 45 labels usable.
- Hindi or Hinglish searches are put into English first. That fixed the ones that missed. About 1 in 10 short Hinglish searches still comes back untranslated.
- About 45 requests at once hit Sarvam's rate limit. The code waits and retries; 004 must not send many at once.
- Titles, summaries and events can still be subtly wrong. One of eight test summaries said the listener learned to count, when it was the speaker. Families need to be able to correct them (004).

## Decision at the end

- **A4 and A5 hold:** go on to 003.
- **A4 fails for elders:** stop. Try clearer recording first (phone closer, quieter room). If that does not help, rethink with the owner before building more.
- **Only A6 or A8 fails:** go on. Members can correct speakers, and search can translate the question first.

## Left out

Saving anything to a database, any change to the app, chapters, reading aloud.
