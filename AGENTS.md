# Working in this repo

1. **Spec first.** No feature code without an approved `specs/NNN-name.md`. Order and status: `specs/README.md`.
2. **Ponytail always.** Use the `ponytail` skill for every coding task: the smallest complete change, no code "for later".
3. **Read before building:** `specs/product.md`, `specs/architecture.md`, and the feature's own spec.
4. **Spec and code agree.** If building shows the spec is wrong, change the spec in the same piece of work and say so.
5. **Checks:** `npm run check` (types, tests, build). For UI, also look at it at 375px and 1280px wide.
6. **SQL is only added.** Never edit a file in `supabase/` that has run on the live database; add a new one. `privacy-test.sql` changes with each.
7. **SQL before merging.** The owner runs a new SQL file on the live database first, then the privacy test. Merged first, family pages break.
8. **`main` is live.** Pushing to it changes the real site, so work on a branch.

## Ask first

- Adding a dependency
- Sending any real family recording to an outside service
- Committing, pushing or deploying

## Never

- Put real family names, photos or recordings in the repo. Sample data is fictional.
- Expose Sarvam or Supabase service keys to the browser.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
