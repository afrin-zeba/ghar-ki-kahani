# 004: recording to story

**Purpose:** How a voice recording becomes a saved story, in its own language and English.

**Status: approved and built 27 Dec 2026.** Waiting for the owner to set up the database and try it live.

A real family records a story. The app keeps the audio, writes it down in the language it was told in and in English, and gives it a title and summary. The family can read it, listen to it, correct it and delete it.

## Owner decisions in this spec

Approving the spec accepts these three. Any of them can be changed first.

1. **The live app sends families' recordings to Sarvam** to be written down. The recorder says so before anyone records. This does not cover the 002 test recordings, which still need their own yes.
2. **Daily limits,** because anyone can sign up: 30 minutes of recording per family and 90 minutes for the whole app. 90 minutes is about ₹55 to ₹70 a day at most. Over the limit, a recording is still saved and is written down the next day.
3. **Anyone in the family can correct a story. Only the person who recorded it, or the person who told it, can delete it.**

## What the owner does

**Before it goes live**

1. **Before pushing,** or family pages stop working: pastes `supabase/stories.sql` into Supabase's SQL editor and runs it, then runs the longer `supabase/privacy-test.sql` and sends back the result.
2. Adds `SARVAM_API_KEY` to Netlify's environment variables. "No retention" must still be set in Sarvam.
3. Checks how much Sarvam credit is left, and the price of Sarvam 105B: the introductory price was due to end with 2026.
4. Pushes, once it works on the Mac.

**After**

5. Records on a real iPhone and a real Android on the live site (A11).
6. Puts Supabase's secret key in `.env.local`, only for `npm run backup`. Never on Netlify, never in chat.

## What people can do

1. **Record** up to 20 minutes, or choose an audio file, as now. Listen back, then "Add to the family".
2. **Watch it finish.** The page says what is happening. A 5-minute story should take a minute or two (to be measured).
3. **Leave whenever they like** once it is uploaded. Writing continues while anyone in the family has the app open, and picks up where it stopped when someone next opens it.
4. **Read and listen** in the scrapbook and record player that exist today.
5. **Correct** the title, summary, any paragraph in either language, and who was speaking.
6. **Delete** a story. The audio, text and events all go, after one clear question. It cannot be undone.

## Screens

Existing screens keep their look. These are the changes:

| Screen | Change |
|---|---|
| Record | The "nothing is kept yet" note goes. One line under the agreement box: "Kept privately for your family. Sent to Sarvam AI to be written down." |
| Record, after "Add to the family" | Upload progress, then "Saved. We are writing it down." If the upload fails: the recording stays on the page with **Try again** and **Save to this device** |
| Record, leaving early | The browser warns before an unsaved recording is lost |
| Question and person pages | Real stories. Being written, waiting for tomorrow, or failed, each in plain words. A failed story can still be played, and has **Try again** |
| Story | A **Correct** button opens a form in the same look, with Delete at the bottom |
| Two voices | Each paragraph shows who spoke. An unnamed voice is "Another voice" until someone chooses a name in Correct |

Until 005, a real family still has one question, so every new story answers that one.

## How a recording becomes a story

```
uploading -> uploaded -> transcribing -> translating -> ready
                  (3 failed tries at one step) -> failed, with Try again
```

1. The database checks the limits and creates the story. The browser then uploads straight to private storage.
2. An open page asks the server for the next step every 5 seconds, and a recording that Sarvam is still working on is looked at every 15 seconds however many pages are open (013). The next one starts at once when a step finishes early. **Each step makes one kind of Sarvam call, saves the result, and ends,** because Netlify stops a request after 30 seconds.
3. Transcribing: the Sarvam job number is saved before the job starts, so a crash never pays for it twice. The family's names are sent along, so they are spelled right.
4. Translating: one group of paragraphs per step, each saved as it arrives. English stories skip this. Last comes the title, summary and events.
5. A step is claimed in the database for 60 seconds, so two open phones never do the same work twice.

**Simpler than `architecture.md` says:** no `after()`. It would only save a few seconds, and an open page has to ask anyway. The cost is that a story waits if everybody closes the app at once. Search vectors move to 007, where they are first used. `architecture.md` is updated with the build.

## Rules

- **The database enforces privacy and limits, not page code.** Members see only their own family's stories. Audio sits in a private folder with the same rule, and plays through links that expire after an hour.
- An audio file can be uploaded only for a story the database has just created, so storage cannot be used for anything else. At most 25 MB a file, and 100 MB a family for now; the free plan holds 1 GB in all.
- Deleting a story does not give back that day's minutes.
- The agreement box must be ticked, and the time is saved with the story.
- **Never invent.** An event must point to a paragraph that exists, or it is dropped. Dates stay as vague as they were said.
- A correction is never overwritten by Sarvam. Try again keeps every step already done.
- The voice that speaks longest is taken to be the teller, until someone corrects it.
- A family can add 20 recordings a day.
- If no words are heard, the story says so and keeps the audio.
- Someone with a story cannot be removed from the tree until the story is deleted or given to the right person.
- The Sarvam key and Supabase's secret key never reach the browser. The Supabase address does, inside upload and playback links; it is not a secret.
- If the Sarvam key is missing, recordings are still saved, and wait.
- The sample family stays as it is and never calls Sarvam.

## How it is built

- **No new dependency.**
- `supabase/stories.sql`: tables `stories`, `segments`, `events` and `usage` (minutes per family per day); the private audio folder; access rules; functions to create a story, claim a step, save a step, try again, correct and delete.
- `supabase/privacy-test.sql`: gains stories, audio and limits.
- `lib/pipeline.ts`: `advance(familyId)`, one step for whichever story is next. `components/Working.tsx` asks for it through `app/f/[familyId]/next`, because server actions wait in line behind each other.
- `lib/sarvam.ts`: starting a job splits into "create" and "start", and calls made by the website give up before 30 seconds.
- `lib/family.ts`: fills in `stories`. `app/actions.ts`: every write.
- `components/`: `Recorder` and `StoryRow` become real; a new `EditStory`. Recording is set to speech quality, about 5 MB for 20 minutes.
- `scripts/backup.ts`: `npm run backup` copies every table and audio file to `private/backup/` on the owner's Mac. It holds every family's stories, so it must stay there.

## Acceptance criteria

- [ ] A1. A recording made in the app, and an audio file chosen from the device, each become a story with original text, English, title and summary
- [ ] A2. Stopped at every step in turn, the story still finishes later, with no repeated paragraphs and only one transcription job
- [ ] A3. Two people with the same story open never cause the same step to run twice
- [ ] A4. With the connection cut during upload, the recording stays, and Try again and Save to this device both work
- [ ] A5. A story that fails three times says so, plays its audio, and Try again continues from the last good step
- [ ] A6. Over either daily limit, the recording is saved, says it will be written down tomorrow, and is. Deleting stories does not get around the limit
- [ ] A7. Corrections to title, summary, text and speakers are saved and seen by the other member
- [ ] A8. Only the recorder or the teller can delete. Afterwards the text is gone and the audio cannot be opened, even with an old link once it expires
- [x] A9. The privacy test passes: a member of one family cannot read, play, change, delete or add stories or audio in another, and a signed-out visitor can do none of it
- [ ] A10. A 20-minute recording finishes on https://ghar-ki-kahani.netlify.app. Time and cost for a 5-minute and a 20-minute story are written here
- [ ] A11. On a real iPhone and a real Android: record, lose signal, try again, play back, and jump to a paragraph. A recording made on each plays on the other. This also closes the phone checks left from 001
- [ ] A12. Every changed screen fits at 375px and 1280px, and works by keyboard
- [ ] A13. No Sarvam or Supabase key is in the files sent to the browser
- [ ] A14. `npm run backup` copies every story and its audio, and the count matches the database

A1 to A9 are first tested with the computer-voice samples and pretend families.

## Checked so far, 27 Dec 2026

No box is ticked until it works with the real Supabase project and the live site.

- **Database:** the privacy test passes on a throwaway Postgres, all 36 lines, and fails when protections are switched off.
- **A1 to A8, A12 (fit) and A13** passed in Chrome with two pretend people, against a stand-in for Supabase that used the real SQL, and a pretend Sarvam that failed on purpose: each step interrupted, a bad file, silence, two phones at once, both limits, and a story of 100 paragraphs.
- **Real Sarvam:** the nine computer-voice samples joined into one 2-minute recording were ready in 9 seconds, 16 of 16 paragraphs translated. This says nothing about elders' speech.
- **Backup** was tried against a pretend server only: it copies past 1,000 rows and reports missing recordings.
- **Real Supabase:** the owner ran both files on 27 Dec 2026 and reported 36 of 36 PASS (A9).
- **First real recording:** on 27 Dec 2026 the owner recorded a story on the Mac with the real Supabase and Sarvam. It became a story with no errors and no repeated steps.
- **Still open:** A10, A11 and A14 on the real services, A12 by keyboard only, and real phones. The leaving warning covers links and closing the tab, not the browser's Back button inside the app.

## Risks

- **Elders' speech is still unproven.** 002 has only been run on clear computer voices. The first real stories will show it. If they come out badly, stop and rethink before 005.
- **Sarvam credit can run out.** Recordings are then kept and wait. The limits slow this down; they do not add credit.
- **One link in the chain is a guess:** that a 20-minute file moves from Supabase to Sarvam within 30 seconds. A10 tests it. If it does not, that step moves to a Netlify background function, which gets 15 minutes; whether the free plan includes those must be checked first.

## Left out

"New" marks on unheard stories, notifications, search and timeline (007), a choice of question each week (005), restoring from a backup (before the pilot), reporting or blocking misuse.
