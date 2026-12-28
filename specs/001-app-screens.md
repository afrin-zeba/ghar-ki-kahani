# 001: UI on sample data

**Purpose:** How every screen looks and moves, built first with a made-up family.

Every screen, clickable, using a fictional family. No accounts, saving, uploads or AI. Later features replace the sample data without rebuilding screens.

**Third direction.** A flat photo wall was too basic and a hand-inked cartoon room was too childish. The owner asked for realistic, smooth and immersive, pointing to a [3D line of hanging prints](https://shutabug.com/shop/prints/its-2008-and-youre-watching-mtv) and a [scrapbook that opens](https://eswaryakotha.com/). We follow their finish and motion. All artwork is our own.

## The core journey

1. **The line.** Illustrated prints hang from a line on wooden clips, one print per weekly question. Drag, scroll or use arrow keys; prints swing and bend with the movement and one settles in the middle. The line is always full, and runs in time: this week in the middle, next week and "coming soon" to the right, earlier weeks to the left. What is still to come is dimmed and locked. *(Added 28 Dec 2026.)*
2. **The question.** Tapping a print opens the question in clean cursive, with every story the family told in answer.
3. **Read** opens a scrapbook: the cover swings open and pages turn. A tap on the right side turns forward, on the left side back. The story is in English. Pages hold words only, no pictures, so any story makes a complete book.
4. **Listen** shows a record player: tap the disc, it leaves its sleeve and settles on the platter, the arm drops, and the original recording plays in the language it was spoken. Coming from the scrapbook's "own voice" button, the record starts by itself.

## Look

- **Mood:** dark, warm room; soft lamp light; prints, wood, paper and vinyl carry the colour.
- **Prints:** vintage matchbox labels, one per question: a realistic, softly lit everyday object over sun rays, printed in colour dots. No people and nothing tied to one faith. Always shown whole, never cropped, with a paper border. A new question needs an object in `scripts/label.js`.
- **People** are never drawn. Each person is their own record with two label colours, so it suits any religion or culture. The same record plays in the record player.
- **Questions** suit anyone: any age, faith, income or schooling. They never name one relative. The unasked ones are in `lib/questions.ts`.
- **Materials look real:** wood grain, paper fibre, vinyl grooves, true shadows.
- **Type:** Allura for cursive headings, Tiro Devanagari Hindi for reading, Mukta for controls.
- **Motion:** weight and ease, never bouncy or jittery. Target 60 frames a second.

## Screens

| Screen | Where | Behaviour |
|---|---|---|
| The line (home) | `/f/[family]` | 3D line, plus a plain list view |
| Question | `/f/[family]/q/[question]` | Cursive heading, stories with Read and Listen |
| Read | same page, `?read=` | Scrapbook |
| Listen | same page, `?play=` | Record player, words follow along |
| Family tree | `/f/[family]/tree` | One row per generation; tap a person for their stories |
| Person | `/f/[family]/person/[id]` | Who they are and their stories |
| Record | `/f/[family]/record` | Choose speaker, confirm consent, record, play back |
| Family chat | `/f/[family]/chat` | Messages, voice notes, shared stories; swap this week's question for another |
| Welcome, sign-up, create family, invite | `/`, `/start` | Step by step. Home in the menu leads to `/` without signing out, and someone with a family sees "Open your family" there |
| Join | `/join/sample` | Pick which person you are |

The owner approved and froze this UI on 26 Dec 2026. Timeline and search are built with feature 007 and the book with 008, in the same look.

## Acceptance criteria

- [x] A1. Prints hang on wooden clips, swing and bend while moving, and settle with one centred
- [ ] A2. The line works by mouse, wheel, touch and keyboard, and each print can be opened
- [x] A3. A question shows its stories, each with Read and Listen
- [x] A4. Read: the book opens and its pages turn; one page at a time on phones
- [x] A5. Listen: tapping the disc moves it to the platter, the arm drops, audio plays; pausing lifts the arm
- [x] A6. Words highlight as they are spoken; tapping a line jumps there
- [x] A7. Without 3D support, or with the list view, everything still works
- [x] A8. Tree: four generations in the right rows; people link to their stories
- [x] A9. Sign-up goes from welcome to the line; required fields are checked; it says nothing is saved
- [ ] A10. Record needs a speaker and consent first, works in the browser, and explains a blocked microphone
- [x] A11. Chat: a typed message appears; a voice note plays
- [x] A11b. Chat: choosing another question changes it on the line, in chat and in record; answered questions keep their stories
- [x] A12. Processing, failed and empty states are clear
- [x] A13. Every screen can be reached by tapping
- [x] A14. Works at 375px and 1280px wide; keyboard focus is visible; tap targets are at least 44px
- [ ] A15. Reduced motion: no swinging, turning or spinning; everything still works

**Still to check on real devices:** touch dragging, frame rate and a real microphone on one iPhone and one Android (A2, A10); the photo line with the system's reduced motion setting on (A15). These were only tested in a desktop browser, with a generated tone standing in for the microphone.

## Open question

"Dadi" to one person is "Mummy" to another. Sample data uses one shared family name per person. Feature 003 must decide whether the name shown depends on who is looking.
