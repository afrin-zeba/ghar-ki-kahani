# 012: app bugs: dropdown arrow, chat lag, question lag

**Purpose:** Moves the dropdown arrow in from the edge, and makes sending a message and changing the question feel immediate.

**Status: approved and built 29 Dec 2026.** Merged and live the same day. The owner finds chat still slow there: see the second round at the end. No database change is needed.

## What was reported, and what was found

**Spec 011 does not fix the two lags.** It made switching tabs fast. Sending and changing are separate, and were measured with 011 included.

| # | Report | Cause |
|---|---|---|
| 1 | The arrow in a dropdown sits too far right | It is the browser's own arrow, which ignores the space we leave inside the box. Every dropdown in the app has it |
| 2 | Sending a chat message lags | The message shows at once, but says "Sending" until the server has saved it **and built the whole chat page again**. Messages also wait in line behind each other |
| 3 | Changing the question lags | The old question stays on screen until the server has saved the change and built the page again. Until then only the button changes, to "Changing…" |

**Measured** on a computer, with a pretend database that takes 0.2 seconds to answer each request:

| | Time |
|---|---|
| One message: shown | 0.02 seconds |
| One message: "Sending" gone | 2.2 seconds |
| Three messages sent together: "Sending" gone from any of them | 3.1 seconds |
| Changing the question: new one shown | 1.5 seconds |

These show where the time goes. They are not the live site's times.

**The other person waits too.** Their chat asks for news every 5 seconds, and down to once a minute when it has been quiet and untouched (006). Then it loads the page again.

## Owner decisions in this spec

Approving the spec accepts these three. Any of them can be changed first.

1. **A changed question shows before it is saved.** If saving fails, the old one comes back and the page says why.
2. **A lively chat asks for news every 2 seconds instead of 5,** for one minute after a message is sent or arrives. This uses more Netlify credits, only while people are talking. The slowing down after that stays as in 006.
3. **All dropdowns change,** not only the two in the picture, so they match.

## What people will see

| Where | Change |
|---|---|
| Every dropdown | The same thin arrow, 16px in from the right edge. Long choices stop before it |
| Chat, sending | "Sending" goes as soon as the message is saved. Several messages in a row do not wait for the page |
| Chat, voice note | The same. Uploading the sound still takes as long as the connection needs |
| Chat, changing the question | The new question shows as soon as it is chosen, and **Answer** opens that one |

## Rules

- "Sending" goes only once the database has the message. It is never hidden early.
- Messages are saved in the order they were sent.
- If a message fails, it says "Not sent" with **Try again**, as now. The ones after it still go. Trying again never sends twice.
- A sent message never disappears for a moment while the page catches up, also when someone leaves the chat and comes back.
- "You changed this week's question to…" appears once it is saved.
- The dropdowns stay the phone's or computer's own, so they work by touch, keyboard and screen reader as before.

## How it is built

No new dependency and no SQL.

- **Arrow:** `app/globals.css`, in the shared `.field select` rule: hide the browser's arrow, draw ours as a background, and leave room for it on the right. All dropdowns use this rule.
- **Sending:** a small route, `app/f/[familyId]/say/route.ts`, takes the place of the `sendMessage` action. Server actions wait in line, and this one also rebuilds the page before it answers. `news` and `next` are routes for the same reason. The route checks sign-in, limits the length, turns the database's refusals into the same words as today, and refuses requests from other sites, which server actions do by themselves. The words for refusals move to `lib/refusal.ts`, so the route and the actions share them.
- `components/Chat.tsx` saves one message after another, marks each as saved, then refreshes the page once in the background. It does not refresh after a failure: without a connection that would leave the page and lose the words. That refresh also clears the copies of tabs loaded earlier (011).
- **Changing the question:** React's `useOptimistic` in `components/Chat.tsx` around the existing action. It puts the old question back by itself when saving fails.
- **News:** the first pause in `useNews` becomes 2 seconds for a minute after a message.
- Add these cases to `scripts/journeys/chat.mjs` and `questions.mjs`, with the slow pretend database used for the measurements above.

**Who is signed in:** the pretend Supabase is asked several times for each message. The live project already publishes a newer signing key (ES256), and with that key our server checks by itself. The public list does not show whether that key is the one in use or only standing by. The owner can see it in Supabase under JWT signing keys.

## Acceptance criteria

- [ ] A1. In every dropdown the arrow sits 16px from the right edge and no text runs under it, at 375px and 1280px, in Chrome and Safari
- [ ] A2. With the 0.2 second pretend database, "Sending" goes within 1 second for one message, and the time for three no longer includes building the page. The times are written here
- [ ] A3. Three messages sent quickly arrive once each, in order, for both people
- [ ] A4. With the connection cut, a message says "Not sent", and Try again sends it once
- [ ] A5. A message sent just before leaving the chat is there on coming back
- [ ] A6. The new question shows within 0.1 seconds of choosing it. When saving fails, the old one returns with a message
- [ ] A7. After a change, the line, the question page and the recorder show the new question
- [ ] A8. In a lively chat, the other person sees a message within 4 seconds on the live site
- [ ] A9. Someone outside the family, or signed out, cannot send through the new route
- [ ] A10. It works on the live site, on a laptop and a phone

## Checked so far

Boxes stay empty until they work on the real services. On 29 Dec 2026, in Chrome on a computer with pretend services and the 0.2 second database:

| | Before | Now |
|---|---|---|
| One message: "Sending" gone | 2.2 seconds | 0.24 seconds |
| Three together: "Sending" gone | 3.1 seconds for all | 0.24, 0.48 and 0.69 seconds |
| Changing the question: new one shown | 1.5 seconds | 0.003 seconds |

The sign-in check was not slowed down in the second measurement, and was in the first. On a project that asks Supabase each time, a message takes a little longer than shown here.

- **A2 to A7 and A9 pass** in `scripts/journeys/chat.mjs` and `questions.mjs`. For A8, the other person saw a message after 2 seconds here.
- **A1:** the arrow was looked at in Chrome, on the join form at 375px and the family settings at 1280px.
- **One failure not explained:** in one of three full chat runs, a finished story did not appear in an open chat within 10 seconds. It appeared after 2 seconds when timed in a later run, beside three other journeys. Watch for it on the live site.

**Not checked:** Safari, the live site, real phones, and Netlify's credit use.

## Left out

Instant delivery through a permanent connection, which would need the browser to talk to Supabase directly. "Seen" and "typing" signs. Deleting a message, which has the same short wait but was not reported.

# Second round: sign out, chat, and taps that wait

**Status: approved and built 29 Dec 2026.** Not committed. Waiting for the owner's answers below and a try on the live site. No SQL.

The owner's fourth point, background voices and filler words in a story, is the third version in [010](010-readable-stories.md). It changes how stories are written and needs SQL, so it can wait without holding these up.

## What was reported, and what was found

| # | Report | Cause |
|---|---|---|
| B1 | "Sign out" is only on the Family page | It was only put there |
| B2 | A chat message still takes long to send | The first round is live. It removed the wait for the page, not the trip to the server: our server checks who is signed in twice, then asks the database to save. How long each part takes on the live site is **not known yet** |
| B3 | Closing the scrapbook takes 4 to 5 seconds | Close only removes `?read=…` from the address, but asks the server for the whole page again and waits for it. Nothing shows that the tap was noticed |

**Other taps that wait for no reason, found while looking:** "Read in English", "Listen", closing the record player, and moving between the player and the scrapbook. The story is already on the page in every case.

**Taps that do need the server:** opening a question, a person, the timeline, search or a book. They show the outline at once, then wait. Coming back to one seen a moment ago waits again.

**Live site, 29 Dec 2026, from the owner's computer:** public pages take 0.6 to 1.2 seconds to begin, once 2.1. That is the floor for anything that asks the server, before a family's own data is loaded.

## Owner decisions

Approving accepts these four.

1. **"Sign out" sits at the top right of every page,** as a small link, and scrolls away with the page. In chat it stays, because chat opens at its newest message. It is not in the bottom menu, which is full on a phone.
2. **It asks once before signing out,** because coming back needs a new code by email.
3. **"Sending" shows only if a message has not been saved after 2 seconds.** Until then it looks sent, as in other chat apps. "Not sent" shows as now. This replaces the first round's rule that "Sending" is never hidden early.
4. **A page seen in the last 5 minutes opens again at once,** as the tabs do. It may miss what someone else added in those minutes. Whatever you change yourself always shows.

## What the owner does

1. **Netlify, Functions, Region:** says which region is chosen. The database is in Mumbai. If the site runs far from it, every question to the database crosses the world, and no code change removes that.
2. **Supabase, JWT signing keys:** says whether the current key is ECC (ES256) or the legacy secret.
3. **After the merge:** signs in on the live site in Claude's browser, in a test family, so the times can be measured there.

## What people will see

| Where | Change |
|---|---|
| Every family page, the welcome page and the start pages, when signed in | "Sign out" at the top right. It says "Signing out…" once confirmed |
| Family page | The old "Sign out" goes |
| Chat, top right | "2 people" moves under the family's name to make room |
| Scrapbook and record player | Open, close and switch at once |
| Opening a question from the line | The page loads while the picture's 0.8 second animation plays, not after it |

## Rules

- Signed-out visitors see no "Sign out". Someone signed in sees it in the sample family too, because it is on every page.
- While a recording is running or unsaved, the Record page first asks its own question, that the recording will be lost.
- After signing out, nothing of the family stays in the browser's kept pages.
- The browser's Back button still closes an opened scrapbook or player, and a shared link to a story still opens it.
- Another person's message still arrives by asking every 2 seconds in a lively chat, then loading the page.

## How it is built

No new dependency.

- **Opening and closing:** `window.history.pushState` and `replaceState`, which Next.js supports for this, in a small `components/StoryLink.tsx`. The question page loads itself again after 50 minutes, because links to audio last an hour. The links stay real links, so opening in a new tab works.
- **Sign out:** one small component, `components/SignOut.tsx`, in the root layout. So `/join` is now made for each visit instead of being stored. It uses the existing `signOut` action.
- **Chat:** `app/f/[familyId]/say/route.ts` stops asking who is signed in, because the database function checks it anyway, and `proxy.ts` skips this one address. That leaves one question to the database, which checks and saves.
- **Chat page:** asks for messages at the same time as the family, not after it. This is what the other person waits for. It also closes most of a gap in which a story could become ready, count as seen, and not be shown. That probably explains the one unexplained failure of the first round.
- **Pages kept:** `staleTimes.dynamic` of 300 seconds in a new `next.config.ts`. It is marked experimental by Next.js. Every change already clears kept pages (011).
- **Opening from the line:** `components/PhotoLine.tsx` starts loading when tapped.
- **Measuring:** the chat route reports how long the save took, in milliseconds, in a `Server-Timing` header. It holds no names or words.

**If the live times show the distance is the cause,** moving the site or the database closer is a separate decision, with its own costs. It is not part of this.

## Acceptance criteria

- [ ] B1. "Sign out" is on every page listed above at 375px and 1280px, covers nothing, and works by keyboard
- [ ] B2. Cancel keeps the person signed in. Confirming ends on the welcome page, and Back shows no family page
- [ ] B3. With a 0.7 second delay on the server, the scrapbook and player open, close and switch within 0.1 seconds, and ask the server for nothing
- [ ] B4. Back closes an opened story. A link to a story opens it, also in a new tab
- [ ] B5. A page seen within 5 minutes opens within 0.1 seconds with the same delay, and shows a change made meanwhile by the same person
- [ ] B6. A quick message never shows "Sending". A slow one does after 2 seconds. A failed one says "Not sent", and Try again sends it once
- [ ] B7. Signed out, from another family or from another site, nothing can be sent. The privacy test still passes
- [ ] B8. On the live site, the times for sending a message, for the other person seeing it, and for closing a story are written here
- [ ] B9. It works on the live site, on a laptop and a phone

## Checked in the second round

On 29 Dec 2026, in Chrome with pretend services. Boxes stay empty until they work on the live site.

- **B1:** 13 pages at 375, 900 and 1280px, also while someone waits to join. Nothing is covered. By keyboard: not tried.
- **B2:** Cancel stays. Signing out ends on the welcome page, and Back shows nothing of the family.
- **B3, B4:** with the 0.7 second delay, opening, switching and closing took 18 to 78 milliseconds and asked the server for nothing. Back closes a story. A new tab was not tried.
- **B5:** a person's page opened again at once.
- **B6, B7:** pass. The privacy test has 126 lines, all PASS.
- All the older journeys pass.

**Not checked:** B8 and B9, so how long chat takes on the live site is still not known. Also Safari, real phones, signing out with an unsaved recording, and sending just as a session expires.

## Left out

Loading every question and person ahead of time, which would cost Netlify credits on every visit. Keeping family pages on Netlify's servers, because they are private. Instant delivery through a permanent connection.

---

# Third round: removing someone who has joined

**Status: asked for and built 29 Dec 2026.** Not committed. No SQL.

## What was reported, and what was found

On the "Who is in the family?" page (Add a person), one person had no "Remove", and their row was thinner.

- **No "Remove":** on purpose until now. The page hid it for everyone who has joined (003). Their access could only be ended under "Manage family" on the Family page, and nothing here said so.
- **Thin row:** the button gave the row its height, so a row without one shrank.

## What people will see

- Whoever joined first sees "Remove" beside everyone except themself. For someone who has joined it asks first: they can no longer open anything, and every invite link stops working.
- Their access ends first, then their card leaves the tree. **If they told a story or wrote in the chat, the card stays,** so nothing of the family's is lost, and the page says why.
- Everyone else sees "Joined" beside a person who has joined, not a button. They still cannot put anyone out (007).
- Every row has the same height.

## How it is built

`components/Start.tsx` uses the two existing actions, `removeMember` and then `removePerson`. The database already checks who may. `components/Start.module.css` gives the row its height. "Edit" on a person's page and "Manage family" stay as they are.

## Acceptance criteria

- [ ] C1. Whoever joined first removes someone who joined through the link: the card is gone, and that person can open nothing
- [ ] C2. Cancel changes nothing
- [ ] C3. Someone with a story or a message loses access and keeps their card, and the page says why
- [ ] C4. Another member sees "Joined" and no button
- [ ] C5. All rows are equally high at 375px and 1280px

**Checked 29 Dec 2026:** C1 to C5 pass in `scripts/journeys/families.mjs`, in Chrome with pretend services. C3 was tried with a chat message, not with a story. Boxes stay empty until they work on the live site.
