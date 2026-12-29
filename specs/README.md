# Specs

**Purpose:** Lists every feature, how far it is, and how a new one gets built.

| # | Feature | Status |
|---|---|---|
| 001 | [UI on sample data](001-app-screens.md) | Approved and frozen 26 Dec 2026. Phone checks left for 004 |
| 002 | [Prove Sarvam on real voices](002-voice-test.md) | Built. Works on computer-voice samples. Waiting for real recordings |
| 003 | [Families and sign-in](003-family-sign-in.md) | Built. Database set up, privacy test passed. Live, and real email sign-in works. Open to everyone since 27 Dec 2026. Waiting for a second person to join by link. Owner chose to build it before the 002 real recordings |
| 004 | [Recording to story](004-record-a-story.md) | Live since 27 Dec 2026, first real story saved. Still to check: a recording made on the live site, both phone types, 20 minutes, backup |
| 005 | [Weekly question](005-weekly-question.md) | Merged 27 Dec 2026. Live database ready, privacy test passed. Waiting for a live try, and for someone to read the 10 translations |
| 006 | [Family chat](006-family-chat.md) | Merged 27 Dec 2026. Live database ready, privacy test passed. Waiting for a live try and real phones |
| 007 | [Timeline, search and leaving](007-timeline-and-search.md) | Built 28 Dec 2026. Look approved, live database ready. Waiting for a live try |
| 008 | [Year-end book](008-story-book.md) | Built 28 Dec 2026. Look approved, live database ready. Waiting for a live try |
| 009 | [Each person's question language](009-choose-your-language.md) | Built 28 Dec 2026. Live database ready. Waiting for a live try |
| 010 | [Told as a story](010-readable-stories.md) | First version built 28 Dec 2026, live database ready. Second version, with scenes and build-up, built the same day. Live database ready. Waiting for the owner to read real stories. **Third version (background voices, filler words): built 29 Dec 2026. Run `cleaner.sql` after merging, not before** |
| 011 | [Fixes from the first feedback](011-first-feedback.md) | Built 29 Dec 2026. Merged and live. A wider Record page is built but not merged. Waiting for the owner to try it live |
| 012 | [App bugs: dropdown arrow, chat and question lag](012-app-bugs.md) | First round merged and live, 29 Dec 2026. Second round (sign out, chat, taps that wait) and third round (removing someone who has joined) built the same day, waiting to be merged and tried live |
| 013 | [Try it without signing in](013-try-without-signing-in.md) | Built, 29 Dec 2026: a private try-out family for a day, with one recording and a little of each feature. Tested with pretend services. Waiting for `guests.sql`, merging, and a try on the live site |

Shared context: [product.md](product.md), [architecture.md](architecture.md)

## How a feature gets built

1. Write `NNN-name.md`: its purpose in a line or two, then what the user can do, states, rules, numbered acceptance criteria.
2. The owner approves it.
3. Build with ponytail.
4. Check every criterion and update the table above. **Tick one only when it works on the real services,** not on the pretend ones, and say what was not tested.
5. If it has a new SQL file, the owner runs it on the live database, then the privacy test, and only then is it merged. Merged first, family pages break.

Write a spec only when its turn comes.

## Still unproven

**The biggest risk is how well elders' real speech is understood** (002). Also untried:

- Real iPhone and Android phones, and a 20-minute recording
- A recording made on the live site, and a second person joining there by invite link
- The backup on real data, and using every screen by keyboard only
