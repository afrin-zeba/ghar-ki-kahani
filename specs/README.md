# Specs

| # | Feature | Status |
|---|---|---|
| 001 | [UI on sample data](001-ui/spec.md) | Approved and frozen 26 Dec 2026. Phone checks left for 004 |
| 002 | [Prove Sarvam on real voices](002-sarvam-proof/spec.md) | Built. Works on computer-voice samples. Waiting for real recordings |
| 003 | [Families and sign-in](003-families/spec.md) | Built. Database set up, privacy test passed. Live, and real email sign-in works. Open to everyone since 27 Dec 2026. Waiting for a second person to join by link. Owner chose to build it before the 002 real recordings |
| 004 | [Recording to story](004-recording-to-story/spec.md) | Live since 27 Dec 2026, first real story saved. Still to check: a recording made on the live site, both phone types, 20 minutes, backup |
| 005 | [Weekly question](005-weekly-question/spec.md) | Built 27 Dec 2026. Waiting for someone to read the 10 translations, the database step and a live try |
| 006 | [Family chat](006-family-chat/spec.md) | Built 27 Dec 2026. Waiting for the owner's look, the database step, real phones and a live try |
| 007 | Timeline and search | Not specced |
| 008 | Year-end book | Not specced |

Shared context: [product.md](product.md), [architecture.md](architecture.md)

## How a feature gets built

1. Write `NNN-name/spec.md`: what the user can do, states, rules, numbered acceptance criteria.
2. The owner approves it.
3. Write `NNN-name/tasks.md`, each task pointing to a criterion.
4. Build with ponytail.
5. Check every criterion, tick it, update the table above.

Create a feature's folder only when its turn comes.
