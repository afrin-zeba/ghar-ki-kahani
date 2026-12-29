# 010: told as a story

**Purpose:** Turns a recording into a story that draws the reader in: the scene is set, it builds up, and nothing is made up.

**Status: second version approved and built on 28 Dec 2026.** `retold.sql` was run on the live database the same day. Waiting for the owner to read real stories. **A third version, without background voices and filler words, is built: see the end.** The first version read cold and mechanical. A draft that added lines of feeling was turned down: too heavy, and nobody can know if those feelings are true.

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
- Only the teller's words are rewritten. Another person's stay as they are, under their name. *(The third version below leaves out stray voices.)*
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

# Third version: background voices and filler words

**Purpose:** Keeps stray background voices and filler words out of the written story, without losing anything that was really told.

**Status: approved and built 29 Dec 2026.** Not committed. Waiting to be merged, then for `cleaner.sql`, then for the owner to read real stories.

### The problem

In a real story, one stray word from the background became its own line, "Another voice: …", in large letters on the first page. A filler, "What do you call it?", was printed as if it were part of the story.

| What went wrong | Why |
|---|---|
| A stray voice is in the story | Every voice Sarvam hears is kept, however little it says (004, and the rules above). It also cuts the teller's words in two, so each part is told separately and reads worse |
| Fillers are in the story | Only the last-resort tidying is told to remove them, and "what do you call it" is not in its list. Nothing checks for them. If Sarvam's replies are refused five times and the tidying fails too, the raw translation is shown |
| The stray word may never have been said | We send Sarvam the family's names so that it spells them well. It might hear a name in a noise. **Not proven;** tested below |

### Owner decisions

Approving accepts these four.

1. **A voice that says fewer than 10 words in the whole recording, and that nobody has named, is left out of the scrapbook and the book.** A short real remark is left out too, until someone names the speaker in "Correct". Then it comes back.
2. **Listen keeps everything,** as it was heard, stray voices and fillers included. Nothing is deleted.
3. **Words of doubt are not fillers.** "I think", "maybe" and "I don't remember" stay, as above.
4. **Only the stories this affects are written again,** once. Their wording changes. All others stay as they are.

**Why not leave out every unnamed voice?** Sarvam sometimes hears one person as two. Part of the teller's own story would then vanish without anyone knowing.

### What the owner does

1. **After merging,** once the new code is live: runs `supabase/cleaner.sql` on the live database, then `supabase/privacy-test.sql`. This is the other way round from usual. The new code works without it, and the old code would write these stories the old way again.
2. Reads the story that showed the problem, and two others, beside their recordings.

### Rules

**Stray voices**
- The teller is never left out, however little they say.
- The teller's words before and after a stray voice are told as one piece.
- If someone names the voice, or removes the name, that part is written again.

**Fillers**
- Removed when they add nothing: "what do you call it", "what is it called", "how do I say it", "you know", "I mean", "um", and the same in the languages people speak, such as "kya kehte hain" and "matlab", once translated.
- Kept when they mean something: "What do you call it in Tamil?" is a real question, and "You know my brother" is not a filler.
- Our own code cuts them from the translation before Sarvam writes the story. So they are gone however the story is written, also when every reply is refused.

**Never invent** still holds. Cutting is allowed. Adding is not.

### How it is built

No new dependency, table or screen.

- `lib/chapters.ts`: `strays` finds the voices to leave out, and `withoutFillers` cuts the fillers, with tests. `reading` hides stray voices, also in stories written before this.
- `lib/pipeline.ts`: a stray voice no longer splits the teller's words, and its words may not be used in the story.
- `supabase/cleaner.sql`: marks the affected stories to be written again. No function changes, so the privacy test stays as it is.
- The instructions to Sarvam did not need to change.

**The test with Sarvam comes first.** Made-up recordings with computer voices, a TV sound and a second voice behind them. No real family recording is used. Each is transcribed with and without the family's names. If names appear from noise, the finding and the smallest fix are written here before building on.

### Acceptance criteria

- [ ] B1. A recording with one stray word behind it gives a scrapbook and a book without it. Listen still has it
- [ ] B2. The teller's words around it read as one story
- [ ] B3. Naming that voice in Correct brings its words back. A voice with 10 words or more shows as today
- [ ] B4. The fillers above are gone from the story, also when every Sarvam reply is refused
- [ ] B5. "What do you call it in Tamil?" and every "I think" or "maybe" stay
- [ ] B6. On 10 made-up recordings with the real Sarvam, no filler and no stray voice reaches the story, and nothing that happened is lost. The result is written here
- [ ] B7. The test with and without names is done, and its result is written here
- [ ] B8. Only affected stories are written again, once
- [ ] B9. The privacy test passes, on a throwaway database and on the live one
- [ ] B10. The owner accepts the story that showed the problem

### Checked so far

On 29 Dec 2026, with made-up recordings by computer voices and the real Sarvam. No real recording was used.

- **B1 to B4** pass in `scripts/journeys/book.mjs`, with pretend services. B5 and the 10-word limit are in `lib/chapters.test.ts`.
- **B6:** all 10 were told as stories. No filler and no stray line was left, nothing that happened was lost, and every "I think" and "maybe" stayed. Four of the ten show the limits below.
- **B7:** in 10 recordings, no name appeared that was not spoken, with or without the family's names. The stray word was heard either way. Sending the names spelled it better once, so they are still sent.
- **B8:** on a throwaway database only the story with a stray voice and the one with a filler were marked. A clean one, a real question and a long second voice were not.
- **B9:** 126 lines, all PASS on a throwaway database. The live one waits.

**Two limits seen in the test**
- With a TV behind the voice, Sarvam heard one teller as two people. Part of their own story then shows as "Another voice" until someone names it in Correct. This is why long unnamed voices are not left out.
- Sometimes Sarvam puts a stray remark inside the teller's own words, with no second voice. Our code cannot see that.

### Risks

- **A long background voice still shows,** such as a TV that is heard clearly. Our code cannot tell it from a relative joining in.
- **A misheard word stays misheard.** If the story has a word nobody said, "Correct" fixes it. This spec does not make Sarvam hear better.
- **Rewriting may change a line someone liked.** That is why only affected stories are touched.

### Left out

A "not part of the story" choice for long background voices, worth adding if they turn out to be common. Cleaning the sound itself. A warning about noise while recording. Removing anything from Listen.
