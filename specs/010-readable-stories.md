# 010: told as a story

**Purpose:** Turns a recording into a story that draws the reader in: the scene is set, it builds up, and nothing is made up.

**Status: second version approved and built on 28 Dec 2026.** `retold.sql` was run on the live database the same day. Waiting for the owner to read real stories. The first version read cold and mechanical. A draft that added lines of feeling was turned down: too heavy, and nobody can know if those feelings are true.

A made-up memory, as Sarvam told it in a trial. Three small phrases it had added are cut here:

> In our lane there was just one radio. It sat in Sharma uncle's house.
>
> When evening came, the whole lane gathered there. Each person brought their own stool, their own mat.
>
> When there was cricket on the radio, nobody would cough.
>
> Then the light went out. It went just when it was the last over.
>
> After that, nobody knew who won. Not till morning did we know. Not till the newspaper came.
>
> My uncle, he did not sleep that night.

**Why the first version is cold:** it squeezes several events into one sentence, so nothing builds up. Its examples are short and plain, and Sarvam copies its examples. The length check also leaves little room to tell a story.

## Owner decisions in this spec

Approving the spec accepts these four.

1. **The story is built, not decorated.** The immersion comes from the scene, the order, the pace and the dialogue. No added feelings, wise remarks or sad lines.
2. **Something said later may come first.** If the teller mentions the place or the people halfway through, the story can open with them.
3. **The exact words live in Listen,** beside the voice. There is nothing to correct or switch in the scrapbook or the book. "Leave this out of the book" stays.
4. **Every recording gets this by itself.** Stories written by the first version are written again.

## What the owner does

1. **Before merging:** runs `supabase/retold.sql` on the live database, after `written.sql`, then `supabase/privacy-test.sql`. It only marks every story to be written again.
2. Reads five real stories beside their recordings: do they draw you in, and is everything true?

## What people can do

1. **Read** opens the scrapbook with the story.
2. **Listen** as before, with the words as they were said.
3. **Fix a mishearing** with the story's existing "Correct" form (004). That part is then written again.

## Rules

**How it is told**
- **Set the scene:** where we are, who is there and how things were then, from whatever the teller said about it.
- **One step at a time.** Each event gets its own moment, with time passing between them.
- **Build up.** The story does not give away its end, and stops on what is at stake before the turn.
- **The turn** gets a short paragraph of its own.
- **People speak** in dialogue, in the words the teller gave them.
- **The voice** is lively and warm, as if told across the table. A funny memory is allowed to be funny.
- **It ends where the teller ends.** No lesson.
- A small, ordinary memory stays small.

**Never invent**
- No name, place, date, number, person, event, object, weather, sound, spoken word or reason that was not said. Nothing that happened is left out. Doubt stays: "I think it was 1968" never becomes "It was 1968".
- Nobody feels, thinks or means anything the teller did not say.
- The code refuses a reply that adds a name or a number, loses a doubt, is far shorter or longer than what was said, still stumbles ("he, he had"), or uses a word that was not said and is not an everyday one. The length limit is loosened just enough for a scene, and everyday telling words such as "home" and "waited" are allowed. It also refuses a story that loses its ending, or that has a paragraph too long to read easily.
- A refused reply is asked for afresh, saying what was wrong. Sarvam does not see its earlier reply, because then it goes back to copying the speech. After five tries that part is tidied paragraph by paragraph, and if that fails too it shows the translated words.

**Working**
- A recording can be opened as soon as it is ready. Until its story arrives, usually seconds later, it shows the translated words.
- A long recording is written in parts of up to 12 spoken paragraphs, each saved as it arrives. Only the first part sets the scene.
- Only the teller's words are rewritten. Another person's stay as they are, under their name.
- The daily limits stay: 40 stories a family and 150 for the whole app. The rest wait until tomorrow.

**Not changed:** the transcript, the translation, the summary, search, the timeline and titles.

## Screens

| Screen | Change |
|---|---|
| Scrapbook | Fewer words on a page, and they appear softly, paragraph by paragraph, as the page opens. No movement when the device asks for less |
| Book | The new stories. The look stays |
| Sample family | Its stories are told the same way |

## How it is built

- **No new dependency, table or function.**
- `lib/sarvam.ts`: new instructions in `retell()`, and three made-up examples shown to Sarvam as a conversation. It copies examples more than it follows orders.
- `lib/chapters.ts`: a looser length limit and a few more everyday words, with tests. Fewer words on a page.
- `components/Scrapbook.module.css`: the words appearing.
- `supabase/retold.sql`: every story is marked to be written again. Files already run are not edited.

## Acceptance criteria

Kept from the first version, and checked again:

- [ ] A1. A recording full of repeats, "I mean" and self-corrections reads as a story in the scrapbook and the book, with nothing that happened missing
- [ ] A2. The owner reads five real stories beside their recordings and accepts them: true, and drawing the reader in
- [x] A3. A pretend reply with an added name or number, or with stumbling left in, is refused, and the steps after the last refusal work
- [ ] A4. A recording that mentions no time or place gets none
- [x] A5. Listen, search and the timeline show and find the same words as before
- [x] A6. Recordings made before this are written without anyone doing anything, never twice, and carry on after being stopped
- [x] A7. A 20-minute story is complete, and no page of the scrapbook cuts text off, at 375px and 1280px
- [x] A8. Correcting the spoken words writes that part again
- [x] A9. The privacy test passes, on a throwaway database and on the live one
- [ ] A10. It works on the live site

New:

- [x] A11. On 20 made-up memories with the real Sarvam, no story adds a feeling, a lesson or an event. Smaller slips are counted and written here. **Result:** 18 were told as stories and 2 fell back to tidied speech. None added a feeling, a lesson or an event. 6 of the 18 had a small slip, such as a reason nobody gave ("so that nobody would see"), or a short line left out ("We knew it")
- [x] A12. Each of those 20 opens with the scene, if the teller gave one, and does not give away its end early
- [x] A13. The words appear softly at both widths, and at once when the device asks for less movement (the last part read in the code, not seen)

## Risks

- **Small slips.** In the trial Sarvam sometimes added a detail such as "I took it home", or "They sat, and the radio played". The checks catch some, not all (see A11). More room to tell a story means more room to slip.
- **A thin recording makes a thin story.** A scene can only be set from what was said.
- **A wrong transcript makes a smooth, wrong story.** Elders' speech is still unproven (002).

## Left out

Added feelings, correcting the written story by hand, rewriting in the original language, choosing a style, music, pictures made for a story, and a follow-up question while recording.
