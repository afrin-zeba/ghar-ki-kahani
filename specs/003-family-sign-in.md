# 003: families and sign-in

**Purpose:** How people sign in, start a private family and invite relatives.

A person signs in with a code sent to their email, starts a real family, adds people and invites the rest. After this, the family tree is saved and private. Recording, questions and chat stay a preview until 004 to 006.

## What the owner does

**Before building**

1. Creates a free Supabase project in the Mumbai region.
2. Creates an app password on the Gmail account that will send the codes. Families see this address, so a new account made for the app is better than a personal one.
3. Connects that Gmail account in Supabase. This comes before step 4: a new free project cannot change its email text until it has its own sender.
4. Changes two email templates, **Magic link or OTP** and **Confirm sign up**, to show the code `{{ .Token }}` instead of a link.
5. Puts the project URL and publishable key in `.env.local`. Never the secret key.

**After building**

6. Pastes `supabase/setup.sql` into Supabase's SQL editor and runs it.
7. Pastes and runs `supabase/privacy-test.sql`, and sends back the result.
8. Signs in with a real email, and joins with a second one.
9. Adds `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to Netlify's environment variables, before pushing. `.env.local` stays on the Mac, so the live site cannot see it.
10. Pushes, once it works on the Mac.

## What people can do

1. **Sign in:** type an email, receive a code, type it in. Supabase decides its length, 8 digits today, so the app accepts 6 to 10. They stay signed in on that device and can sign out.
2. **Come back:** someone who already has a family goes straight to it.
3. **Start a family:** name it, choose the language, give their own name.
4. **Add people,** including babies, elders and those who have passed. Anyone in the family can add or correct a person later, from the family page.
5. **Invite:** copy one link and send it to the family group.
6. **Join:** open the link, sign in, choose who they are.
7. **Look around the sample family** without signing in, as now.

## Screens

Existing screens keep their look. These are the changes:

| Screen | Change |
|---|---|
| Start, code | Real code. Messages for a wrong code, an old code, and asking again too soon. "Send a new code" after 60 seconds |
| Start, family | Also asks the person's own name, so the tree begins with them |
| Start, people | "They are my grandmother" does not say whose mother. It becomes **"They are the [mother] of [Papa]"**, choosing anyone already in the tree. A second field asks what everyone calls them, such as "Dadi" |
| Start, invite | Copies a real link |
| Join | Email and code first, then "Which one are you?" Someone who is not listed is told to ask the person who invited them. *(Replaced by 011: they add themself, and the family approves everyone who joins.)* |
| Person | An Edit button: name, what everyone calls them (their name, if left empty), birth year, year they passed. Remove, if they have not joined |
| Family | "Add a person" beside "Invite family", and Sign out |
| Record and chat, real family | Say plainly that nothing is saved there yet |

Relations offered: mother, father, husband or wife, child, brother or sister.

- Adding a second parent asks whether the two are a couple. Adding a child asks whether the partner is also a parent. Both can be unticked; nothing is assumed silently.
- A brother or sister shares that person's parents, so at least one parent must be in the tree first. The form says so.

## Rules

- **The database enforces privacy, not page code.** A member reads and writes only their own family. A signed-out visitor reads nothing but the sample family, which is not in the database.
- A page trusts only a verified sign-in, never the cookie alone.
- The website never holds Supabase's secret key. Creating a family and joining one run as small database functions.
- Anyone who signs in can start a family. The owner opened this on 27 Dec 2026; before that, only emails on a list could. Because strangers can now start families, 004 needs a limit for the whole app, not only per family, before recordings spend Sarvam credit.
- An invite link is long and random, works for the whole family, and stops after 14 days. Before sign-in it shows only the family's name and who sent it.
- One account per person in the tree, and one person per account in each family.
- A family has at most 100 people. Names have at most 60 characters.
- Errors keep what was typed.
- If the Supabase settings are missing, the sample family still works and Start says sign-in is unavailable, so a wrong setting never takes the whole site down.

## How it is built

- **Dependencies, approved with the plan:** `@supabase/supabase-js`, `@supabase/ssr`.
- `supabase/setup.sql`: tables `families`, `members`, `people`, `relationships`, `invites`; access rules; functions `create_family`, `add_person`, `invite_link`, `read_invite`, `accept_invite`.
- `supabase/privacy-test.sql`: makes two pretend families, tries to cross between them, reports each attempt, and undoes everything.
- `lib/supabase.ts`: the connection for the signed-in person. `proxy.ts`: keeps them signed in.
- `lib/family.ts`: `getFamily(id)` returns the same `Family` object the screens use today, from the database or the sample. Pages that import `lib/fixtures.ts` use it instead.
- `components/`: `SignIn`, `Start`, `Join`, `EditPerson`, and `useSend`, which keeps typed text when something fails.
- `lib/relations.ts`: turns "mother of Papa" into tree links, with tests.
- `app/actions.ts`: every write. `app/join/[token]/page.tsx`: the invite.
- All Supabase calls happen on the server, so no key reaches the browser.

A new family sees the first question on the fixed list and no stories. Saving the week's question is 005.

## Acceptance criteria

- [x] A1. A real email receives a code within a minute, and the code signs them in
- [ ] A2. Wrong code, old code, asking too soon and no connection each show a clear message and keep the email typed
- [ ] A3. After closing the browser they are still signed in, and going to Start opens their family. Sign out works
- [x] A4. Anyone who signs in can start a family, and sees only their own
- [ ] A5. A three-generation family can be added, and the tree draws every link correctly
- [ ] A6. Editing and removing a person is saved and seen by the other member
- [ ] A7. A second person joins by the link, chooses who they are, and sees the same tree. The same person cannot be chosen twice
- [ ] A8. An old or made-up invite link shows a clear message and no names
- [x] A9. The privacy test passes: a member of one family cannot read, add, change or remove anything in the other, and a signed-out visitor reads nothing
- [ ] A10. The sample family works without signing in
- [ ] A11. Every changed screen fits at 375px and 1280px, and works by keyboard
- [ ] A12. No Supabase key is in the files sent to the browser
- [ ] A13. On https://ghar-ki-kahani.netlify.app: sign in, add a person and join by link all work, and no page made for one person is stored and shown to another

## Checked so far, 26 Dec 2026

A box is ticked only once it works with the real Supabase project and a real email. A9 is: the owner ran `setup.sql` and the privacy test there, and reported 18 of 18 PASS. Signed-out visitors were also refused on all six tables.

- `setup.sql` and `privacy-test.sql` ran on a throwaway Postgres: all 18 lines pass, nothing is left behind, and the test fails when a protection is switched off.
- A2 to A8, A10, A11 (fit) and A12 passed in Chrome with two pretend people and one stranger, against a stand-in for Supabase that used the real `setup.sql`. An old session was also renewed without signing the person out.
- **Still open:** A13 is partly done: on 27 Dec 2026 the owner signed in on the live site, and its private pages are sent with `no-store`. A real second person joining by link is still to be tried. A1: the owner signed in with a real emailed code on 27 Dec 2026. A4: the owner reported a second person starting a family after the change that day; that families stay apart is covered by the privacy test. A11 by keyboard only is not tested.

A wrong link in the tree is corrected by removing the person and adding them again. Someone who has joined cannot be removed until 007.

## Left out

Google sign-in, passwords, leaving a family, removing members, cancelling invites, deleting a family (007). Switching between several families: the newest opens.
