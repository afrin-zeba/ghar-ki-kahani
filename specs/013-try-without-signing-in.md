# 013: try it without signing in

**Purpose:** How someone can try a little of every feature before giving an email.

**Status: approved and built, 29 Dec 2026.** Tested with pretend services only. Not merged, and not tried on the live site. While it was being built the owner asked for one recording and only a little of each feature, so that people sign in to do more.

## Why

Today a visitor can "Look around a sample family", but only look. They cannot add a person, correct a story, or have a recording written down. A chat message or a swapped question is gone when the page closes. Everything else needs an email and a code.

## What it is

One tap makes a guest account with no email, and gives it its own copy of the sample family. Every feature works, on the real database and the real Sarvam, but only a little of each. Then the page says to sign in with an email to do more. Nobody sees or hears what a guest makes, except someone they invite. After a day it is deleted.

## Owner decisions in this spec

Approving the spec accepts these. Any of them can be changed first.

1. **A guest starts with a copy of the Saxena family and its stories,** because timeline, search and the book need stories.
2. **A try-out lasts 24 hours.**
3. **A little of each feature,** as in the table below. All guests together can record 20 minutes a day, taken from the app's 90. That is about ₹12 to ₹16 a day at most, at the prices in 004.
4. **At most 50 new guests a day,** invited ones included.
5. **One guest recording is written down at a time.** The others wait their turn, so families are not held up.

## How much a guest can do

| Feature | While trying it out | After that |
|---|---|---|
| Record a story | 1 recording, up to 5 minutes | "You have made your recording", with **Sign in to record more** in place of the record button |
| Correct a story | 1 | A message that says what is used up, and to sign in with an email to do more |
| Add people | 2 | The same |
| Change someone's details | 2 | The same |
| Chat | 5 messages and 1 voice note | The same |
| Change the week's question | 1 | The same |
| Search | 3 | The same |
| Invite | 1 person can join | The same, shown to whoever approves the next one |
| Book | Open and read it | Printing and saving as a PDF need an email |
| Stories, listening, family tree, timeline, question language | All of it | |

Limits count for the whole try-out family, so the one invited shares them. Deleting something gives nothing back. A recording that never arrived does not count. The database keeps the limits, so a changed page cannot pass them.

## What the owner does

1. **Before merging:** in Supabase, under Authentication > Rate Limits, raises anonymous sign-ins from 30 to 60 an hour. Looks up the account's limits in Sarvam's dashboard.
2. **Before merging:** runs the new `supabase/guests.sql` on the live database, then `supabase/privacy-test.sql`.
3. **After merging:** turns on "Anonymous sign-ins" in Supabase's Auth settings, and tries it on the live site.

Turning that setting off again stops new guests at once.

## What people will see

| Where | What |
|---|---|
| Welcome page and the email step | **Try it without signing in**, with "A sample family of your own for a day, with a little of every feature. Only someone you invite can see it." |
| Every page, as a guest | A thin line: "You are trying a little of everything. It is all deleted after a day." with **Sign in to do more**, which leads to the email step. On a phone: "Deleted after a day" |
| Family, stories, chat, timeline, search, book | The same as for a real family, with the sample already in it. The guest is Neha |
| Record | The same, with "Trying it out includes one recording, up to 5 minutes long." |
| A recording waiting its turn | "Waiting for its turn. It is saved." |
| Invite | The link works for a day. Whoever opens it can also join without an email, so approving can be tried in a second window |
| **Leave**, in place of Sign out | "Leave the try-out? Everything you made here will be deleted." |

"Look around a sample family" stays. It costs nothing and works when Supabase does not.

## Rules

- A guest can belong only to a try-out family. They cannot start or join a real one, and a real account cannot join a try-out.
- Leaving deletes the try-out family, its recordings included. One left behind is deleted after 24 hours, the next time anyone starts a try-out, once their page has opened, so nobody waits for it. If nobody does, it stays closed but is not yet deleted, so the page never promises the exact minute.
- After 24 hours a try-out opens for nobody, deleted or not.
- Someone already signed in goes to their own family. The button is not shown to them.
- After 50 new guests in a day: "Many people are trying it today. Look around the sample family, or start your own."
- Guest recordings go to Sarvam like any other, and the Record page says so. The sample's own stories are never sent again.
- Real families keep at least 70 of the app's 90 minutes a day, whatever guests do.
- What a guest made is not moved to a real family.

- All guests together also have their own share of each day's searches (300 of 1,000) and stories told by AI (50 of 150), and of the space for audio (110 MB of the app's 950). Real families always keep the rest.

## Staying under the rate limits

There are two, and both count everyone together.

| Limit | Today | What we do |
|---|---|---|
| **Supabase: new guests** | [30 an hour from one internet address](https://supabase.com/docs/guides/auth/rate-limits). Our server makes every guest, so all visitors may count as one address | Raise it to 60 an hour. Our own limit of 50 a day is checked first, so Supabase's is never reached |
| **Sarvam: speech to text** | [20 calls a minute](https://docs.sarvam.ai/api/getting-started/rate-limits) for the whole account on Pay as you go. Sarvam's pages disagree in places, so the dashboard decides | The three changes below |

**Found while checking: families can reach Sarvam's limit already.** While a recording is written down, each open page asks Sarvam every 5 seconds whether it is done. That is 12 calls a minute, so two recordings at once, or one family with two pages open, can pass 20. A refused call counts as a failed try, and after three the story says it failed. The audio is safe and "Try again" works, but nothing was wrong with it.

1. **Ask less often:** every 15 seconds for each recording, however many pages are open. That is 4 calls a minute instead of 12 or more. A story can appear up to 10 seconds later.
2. **"Too busy" is not a failure.** It waits and asks again, and never uses up a try. The same goes for telling the story and preparing search, which ask again after a minute.
3. **One guest recording at a time.** A guest who closes the page gives up the turn after 2 minutes, and gets it back on returning.

These help families even without guests, so they are built and tested first.

**If families alone come near the limit,** Sarvam's Pro plan allows 100 calls a minute. That is a cost for the owner to decide, not part of this.

**Not used:** passing each visitor's own address to Supabase. It [needs the secret key](https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding), which the website never holds.

## How it is built

No new dependency. The installed Supabase library already has guest sign-in.

- `app/actions.ts`: one action that makes the guest account, then the family. The email step and the welcome page get the button.
- `supabase/guests.sql`: marks a family as a try-out, copies the sample into it, and applies the limits, the turns, the 24 hours and the clearing up. It also replaces `claim_step` and `save_step` for the 15 seconds, `claim_chapter` for the guests' share, and `is_member`, so that a try-out that is over opens for nobody.
- `lib/tryout.ts`: the sample, sent to the database when a try-out starts. Its search numbers are in `lib/sample-meanings.json`, made once by `scripts/sample-meanings.ts`, so starting a try-out calls Sarvam for nothing. (The draft put all this in the SQL file. This way the file the owner pastes stays small, and the sample is written in one place.)
- `lib/sarvam.ts` and `lib/pipeline.ts`: a "too busy" reply (429) is told apart from a failure.
- The sample's audio stays in `public/sample/`. Copying it for each guest would use half a megabyte each of the 900 the app allows itself.
- The website still never holds Supabase's secret key. Clearing up uses the same kind of rule as deleting a family (007).
- `scripts/backup.ts` skips try-out families.
- `scripts/journeys/`: the pretend Supabase learns guest sign-in, with a new journey. `README.md` gets the new setup step.

**Known traps**
- **To the database, a guest is a signed-in person.** Every rule that asks only "signed in?" must be checked: `create_family` and `ask_to_join` would let a guest into real families.
- **A guest has no email.** The list of people waiting to join shows one, so it says "Guest" instead.
- **Supabase does not delete old guests by itself,** and advises a CAPTCHA against abuse ([guest sign-in](https://supabase.com/docs/guides/auth/auth-anonymous)). Clearing up deletes the guest accounts too. The daily limit comes first; a CAPTCHA only if it is abused, because it sends visitors' data to another company.
- Guests count towards the 50,000 monthly users in Supabase's free plan. At 50 a day that is about 1,500 a month.

## Acceptance criteria

- [ ] A1. From the welcome page, one tap opens a try-out family within 3 seconds, with no email
- [ ] A2. A guest can do each of these within the limits, and it is still there after reopening the page: add and edit a person, record a story and read it, correct it, swap the question, send a message and a voice note, change the language
- [ ] A3. Timeline, search by meaning, and a person's book work at once on the sample's stories
- [ ] A4. In a second window, someone opens the guest's invite link, asks to join without an email, and is approved
- [ ] A5. Two guests cannot see, hear or change anything of each other's
- [ ] A6. A guest cannot start or join a real family, and a real account cannot join a try-out
- [ ] A7. Every limit in the table holds and says what to do next. So do the 20 minutes and the 50 guests a day, and a real family can still record after guests reach theirs
- [ ] A8. Leaving deletes everything, recordings and account included. After 24 hours a try-out opens for nobody, and the next new one clears it away
- [ ] A9. With "Anonymous sign-ins" turned off, the button gives a plain message, and signing in by email still works
- [ ] A10. The new screens fit at 375px and 1280px and work by keyboard
- [ ] A11. The privacy test, with lines for guests, passes on a throwaway database and on the live one
- [ ] A12. It works on the live site
- [ ] A13. With two pages open, one recording asks Sarvam at most 5 times a minute
- [ ] A14. When Sarvam says it is too busy for 2 minutes, no story fails, and each is finished afterwards without a tap
- [ ] A15. With three guests recording at once, one is written down at a time, the others say they are waiting, and a family's recording starts at once
- [ ] A16. Family pages open as fast as before, with 50 try-outs in the database. The times are written below

**What was tested, on a throwaway database and pretend services, in a hidden Chrome:** A1 to A11 and A13 to A16, except as noted. Nothing is ticked, because a tick means it works on the real ones.

- **A1:** 1.3 seconds, on this computer. The live site will be slower.
- **A3:** with the real Sarvam, six made-up searches each found the right sample story first.
- **A11:** 153 lines pass on the throwaway database. The live one is the owner's step.
- **A14:** Sarvam was "too busy" for 47 seconds, not 2 minutes, while the recording was written down, and for 8 more while the story was told.
- **A15:** with two guests and a family, not three guests.
- **A16:** the five reads behind a page took 1.6 ms together with 50 try-outs in the database, and 1.4 ms under the old rule. The live database has not been measured.

## Left out

Moving a try-out into a real family, a CAPTCHA, a guided tour, choosing who to be, try-outs in other sample families, and counting how many visitors go on to sign up.
