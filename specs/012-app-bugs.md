# 012: app bugs: dropdown arrow, chat lag, question lag

**Purpose:** Moves the dropdown arrow in from the edge, and makes sending a message and changing the question feel immediate.

**Status: approved and built 29 Dec 2026.** Not committed. Waiting for a try on the live site, on a laptop and a phone. No database change is needed.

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
