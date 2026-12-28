# 006: family chat

**Purpose:** How the family sends messages and voice notes to each other.

**Status: approved and built 27 Dec 2026.** Waiting for the owner to see the microphone and Delete, the database step, and a try on the live site and real phones.

The family talks beside its stories. Messages and voice notes are saved, and everyone sees them. Today a real family's chat forgets everything when the page closes.

## Owner decisions in this spec

Approving the spec accepts these four. Any of them can be changed first.

1. **New messages arrive within about 5 seconds while chat is open,** not instantly. The page asks the server for news, the way it already does for stories. Instant delivery would need the browser to talk to Supabase directly, which nothing in the app does today.
2. **Someone who joins later sees the whole chat from the start.** The people already there should know this, so the invite step says it.
3. **Only the person who sent a message can delete it.** It is then gone for everyone, including its audio.
4. **Voice notes stay as sound.** They are not written down and never go to Sarvam. At most 2 minutes; anything longer belongs in Record.

## What the owner does

1. **Before pushing:** pastes `supabase/chat.sql` into Supabase's SQL editor and runs it, then runs `supabase/privacy-test.sql` again.
2. Looks at the new microphone button and the delete control before the feature is called done, because the UI is frozen.
3. Pushes, then sends a voice note between an iPhone and an Android.

## What people can do

1. **Send a message** of up to 2,000 characters.
2. **Send a voice note:** tap the microphone, talk, tap to stop, listen back, then send it or throw it away.
3. **See the family's stories arrive.** When a story is ready it appears in the chat with "Hear the story". Nobody has to post it.
4. **See who changed the question:** "Neha changed this week's question to School Days".
5. **Delete their own** message or voice note, after one clear question.
6. **Read back** through older messages.

## Screens

Existing screens keep their look. These are the changes:

| Screen | Change |
|---|---|
| Chat | The "still being built" note goes. Messages are real, with the day and time |
| Chat, writing | A microphone button beside Send. It becomes a small bar with the time, Stop, then listen back, Send and Discard |
| Chat, sending | The message appears at once, marked "Sending". If it fails: "Not sent", with **Try again**. The words or recording are kept |
| Chat, own message | A small Delete |
| Chat, long | The newest 100, with "Show earlier" at the top |
| Start, invite | One line: people who join can read the whole chat |

## Rules

- **The database enforces privacy and limits, not page code.** Members read only their own family's chat. A person sends only as themself.
- **Trying again never sends twice.** Each message gets its id in the browser, and the database accepts an id once.
- Voice notes sit in a private folder with the same rule as stories, and play through links that expire after an hour. A note can be uploaded only for a message the database has just created, and nobody sees it until its audio has arrived.
- Limits: 500 messages a family a day, 50 of them voice notes. At most 3 MB a note, 20 MB of notes a family, 50 MB for the whole app. Stories may use 900 MB and the free plan holds 1 GB.
- When a family's space for notes is full, the page says so and offers nothing it cannot do. Text still works.
- A deleted or corrected story changes in the chat too, because the chat shows the story itself and not a copy.
- Times are shown in the reader's own time zone, since families live apart.
- Someone reading older messages is not thrown to the bottom when a new one arrives.
- The page stops asking for news while it is hidden, and asks at once when it is opened again.
- **A quiet chat asks less often:** every 5 seconds for the first minute, then slower, down to once a minute after 10 quiet minutes. A tap, a key, scrolling or news brings it back to 5 seconds. Someone watching an untouched page may therefore wait up to a minute.
- The microphone here follows the recorder's rules: a blocked microphone is explained, and it is released afterwards.
- Chat text is shown as plain text. It is never put into the page as HTML, sent to Sarvam or written to the server's logs.
- The sample family stays as it is, and saves nothing.

## How it is built

- **No new dependency.**
- `supabase/chat.sql`: table `messages` (family, who sent it, when, and one of: words, a voice note, or a changed question); a private audio folder `notes`; access rules; functions to send, to make room for a note, to ask for news, and to delete. Asking for news also marks a note as arrived once its audio is in storage, so a connection lost at that moment loses nothing. It also replaces 005's swap function, so a swap leaves its line in the chat in the same step.
- **Stories are not stored as messages.** The chat adds each ready story to the list by its date.
- `supabase/privacy-test.sql`: gains messages and notes.
- `lib/family.ts`: loads the messages. Only the chat page needs them, so other pages should not pay for them.
- `app/f/[familyId]/news/route.ts`: answers with a short code that changes when anything in the chat does. A route, not a server action, because actions wait in line behind each other. The page refreshes only when something did.
- `components/Chat.tsx`: real sending, failure, delete and voice notes. The upload and the microphone code in `components/Recorder.tsx` are shared, not copied.
- `app/actions.ts`: every write. Deleting a note removes the audio first, then the row, as `deleteStory` does.
- `scripts/backup.ts`: also copies `messages` and the notes' audio. (`questions` was added with 005.)

## Acceptance criteria

- [ ] A1. A message sent by one person appears for the other within 10 seconds, and is still there after closing the browser
- [ ] A2. A voice note recorded in chat is heard by the other person. A note over 2 minutes stops by itself
- [ ] A3. With no connection, a message and a voice note both say "Not sent" and keep what was made. Try again sends each once
- [ ] A4. A message sent twice with the same id is stored once
- [ ] A5. A ready story appears in the chat by itself. After it is corrected the new title shows, and after it is deleted it is gone
- [ ] A6. A swapped question shows who changed it, for both people
- [ ] A7. Only the sender can delete. Afterwards the words are gone, and the audio cannot be opened, even with an old link once it expires
- [ ] A8. With 250 messages, the newest show first and "Show earlier" reaches the oldest, with none missing or repeated
- [ ] A9. Reading older messages is not interrupted by a new one
- [ ] A10. Each limit shows a clear message and keeps what was made
- [ ] A11. The privacy test passes: nobody can read, hear, send, delete or upload in another family, or send as someone else, and a signed-out visitor can do none of it
- [ ] A12. Times are right for a reader in India and one in another country
- [ ] A13. `npm run backup` copies every message and note, and the count matches the database
- [ ] A14. Every changed screen fits at 375px and 1280px, and works by keyboard. New messages are announced to screen readers
- [ ] A15. A note recorded on a real iPhone plays on a real Android, and the other way round
- [ ] A16. It works on the live site. An hour with chat open is measured in Netlify credits and written here

## Checked so far, 27 Dec 2026

No box is ticked until it works with the real Supabase project and the live site.

- **Database (A4, A11):** the privacy test passes on a throwaway Postgres, all 64 lines.
- **A1 to A10, A12 and A14 (fit)** passed in Chrome with two pretend people, against the stand-in for Supabase: `scripts/journeys/chat.mjs`. By keyboard, only the voice note's buttons and the question swap were tried.
- **A13** was tried against a pretend server only.
- **Still open:** real phones (A15), the live site and its Netlify credits (A16), and a real backup. A chat in use asks up to 720 times an hour, and an untouched one 60.
- A message that was not sent is kept only while the page is open.

## Risks

- **Asking every 5 seconds uses Netlify credits,** 300 a month on the free plan. What an open chat costs has not been measured. A16 measures it. A quiet chat already asks less often, so that a page left open all day cannot use up the month.

## Left out

Notifications and unread marks, typing and read signs, replies, reactions, photos, editing a message, turning a voice note into a story, search in chat (007), and leaving a family (007).
