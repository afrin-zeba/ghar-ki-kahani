# 011: fixes from the first user feedback

**Purpose:** Makes tabs open without a wait, the record button easy to find, the sample family free of unfinished stories, children tied to both parents, and joining by link open to anyone the family approves, in the tree already or not.

**Status: approved and built 29 Dec 2026.** Pieces A and B were built together. The owner ran `supabase/approve.sql` and the privacy test on the live database the same day, all PASS. Waiting to be merged, for the owner to look at the screens, and for a try on the live site.

## What people said, and what was found

| # | Feedback | Cause |
|---|---|---|
| 1 | Switching tabs lags. **The most important one** | Every tap waits for the server before anything on screen changes. On the live site the sample family's tabs took 0.4 to 1.0 seconds to arrive (16 tries, 29 Dec 2026), and the sample does not even use the database. Real families also wait for it; that is not measured yet |
| 2 | On a laptop the bottom menu covers the record button | At 1440 × 780 the button starts 43px below the top of the menu, and most of it is off the screen |
| 3 | "Who is speaking?" is too small, and "Choose who is speaking" should say "Tap to Record" | The heading is 17px, the same as ordinary text |
| 4 | Nana's story is "ready in a few minutes" for ever, and Nani's "could not be written down" | Both are made-up examples in the sample family, put there to show those states. Nothing is really being written |
| 5 | Someone who joins by the link should be approved by the family | Today anyone with the link is in at once, and can read every story and the whole chat |
| 6 | A child is connected to one parent only, though the husband or wife is in the tree too | It depends on the order people are added. Husband or wife first, then the child: a ticked box connects both. **Child first, then the husband or wife: only one, and nothing asks.** The same happens to a brother or sister added before the second parent. Neither can be corrected later |
| 7 | Someone who opens the invite link but is not in the tree is told to ask to be added first | The join page only offers people already in the tree. Members can already add anyone, from "Add a person" on the Family page; the person joining cannot add themself |
| 8 | Someone can join as the wrong person by mistake, and the real one then cannot join | A name disappears from the join page once taken. Only the person who joined first can undo it, with "Remove" under "Manage family", which also stops every invite link |
| 9 | Someone who misses their name could add themself a second time | Would be new with item 7: nothing compares the names |

## Owner decisions in this spec

Approving the spec accepts these ten. Any of them can be changed first.

1. **Anyone who has joined can approve or reject, and one answer is enough.** Waiting for one particular person would leave a grandparent stuck.
2. **The family sees the email address of the person asking.** Without it, a stranger who picks "Rohan" looks just like Rohan. The join page says so before they ask.
3. **Someone with the link sees the whole family tree once they sign in, before anyone approves them:** names and how people are related, including those who have joined or passed. Today they see only the names not yet taken. They need the tree to find their place in it. They see no birth years, stories, recordings or chat until approved, so a link that reaches a stranger shows them the names and nothing more.
4. **"Tap to Record" always shows, and the button can always be tapped.** If the speaker or the agreement is missing, the tap says which and moves to it. Recording still never starts without both.
5. **On a wide screen the record button moves to the right,** beside the question and the people, and stays in view. This changes the layout of a frozen screen.
6. **The other tabs are loaded quietly when the app opens.** Two costs: about three more page loads on Netlify each time someone opens the app, and a tab can show what was true up to 5 minutes ago.
7. **A child belongs to both husband and wife unless someone unticks it.** The box stays, because a second marriage or a step-parent is real. Children already in the tree with one parent are not changed by themselves: the family adds the second parent with one tap.
8. **Someone who adds themself appears in the tree only after a yes.** Until then the family sees a request, and a rejected stranger never leaves a card behind.
9. **An account can be unlinked by the person themself, or by whoever joined first.** Nobody else, or any member could put another out of the family (007).
10. **A name already in the tree gives a warning, never a refusal.** Two people in one family can share a name.

## What the owner does

1. Looks at the Record page on a laptop and a phone, and the new join and approve screens, before they are called done.
2. **Before merging piece B:** runs `supabase/approve.sql` on the live database, after `retold.sql`, then the longer `supabase/privacy-test.sql`. Merges soon after: between the two, nobody can join by link.
3. Checks Netlify's credit use a week after piece A goes live.

## What people can do

**Piece A: no database change, can go live first**

1. Tap any tab and see it answer at once.
2. See the whole record button on a laptop without scrolling.
3. Look around a sample family where every story can be read and heard.
4. Add people in any order, and have each child connected to both parents.

**Piece B: approval, and mending the tree**

5. **Ask to join:** open the link, sign in, see the family tree, then choose who they are, **or add themself** as someone's wife, son, brother and so on. Choose their question language and wait for a yes.
6. **Approve or reject** someone who asked, from the Family page.
7. **Add a missing second parent** to a child already in the tree.
8. **Unlink** an account from the wrong person, so the right one can join.

Anyone who has joined can add anyone else to the tree, as today.

## Screens

Everything not listed keeps its look.

| Screen | Change |
|---|---|
| All four tabs | The tapped tab lights up at once, and the page's plain outline shows until its content arrives |
| Record | "Who is speaking?" grows from 17px to about 28px. The line under the button says **"Tap to Record"** whenever nothing is being recorded. While recording it shows the time, as now |
| Record, tapped too early | "First choose who is speaking" or "First confirm that everyone has agreed", and the page moves to that part |
| Record, 1000px and wider | Two columns: question, people and agreement on the left, the record button on the right, always in view above the menu. The page uses up to 1440px, and the button is 176px wide in the middle of its side. *(Widened 29 Dec 2026: the owner found the right side too empty.)* |
| Record, narrower | One column, as now. Once the speaker and the agreement are both given, the page scrolls the button into view, clear of the menu |
| Sample: "The First Salary", "College Days", Nana, Nani | The two unfinished stories are gone. Nana's and Nani's pages say "No stories from Nana yet", with a button to record, as for anyone without a story |
| Join | The family tree, to look at. Below it "Which one are you?", as now, and a new last choice: **"I am not here yet"**. The line "Ask Papa to add you to the tree" goes. The button says "Ask to join as Rohan". Above it: "Your family will see your email address, so they know it is you" |
| Join, "I am not here yet" | Their name, what the family calls them, and "I am the [husband or wife] of [Rohan]", choosing anyone in the tree. The boxes for a second parent work as in "Add a person" |
| Join, a name already in the tree | "**Saarim is already here. Is this you?**" with **Yes, that is me**, which chooses that card, and **No, someone else**, which carries on. If that Saarim has already joined: "Someone has already joined as Saarim. If that should be you, ask your family to unlink them", and only **I am someone else** |
| Join, waiting | "Your family needs to say yes. Tell them in your family group." It checks again when they come back to the page, and has a "Check again" button. "Change my answer" goes back to the choice, for a wrong name or relation. Once approved, the family opens |
| Join, rejected | "Your family did not approve this. If that is a mistake, ask them for a new link." |
| Family | At the top, only when someone is waiting: "**Someone wants to join as Rohan**", their email, when they asked, and **Approve** and **Reject**. For someone new: "**Priya wants to join, as the husband or wife of Rohan**", and that approving adds them to the tree |
| Family, a new person whose name is already in the tree | The request also says "There is already a Saarim in the tree", with **It is the same Saarim**, which approves them as that card. Not offered if that card is already taken |
| Person, Edit, on your own page | New: "Not Saarim? **Unlink my account**". It then opens the join page, to choose again |
| Person, Edit, on someone else's page | New, only for whoever joined first and only if that person has joined: "**Unlink this account**". It then offers the invite link to send again |
| Menu | A small dot on "Family" while someone is waiting, also read out by screen readers |
| Invite | "Anyone who has the link can join" becomes "Anyone who has the link can ask to join. Someone in the family must approve them" |
| Add a person: a child | As now: "Mummy is also their parent", ticked. If the parent has had two partners, it asks which one |
| Add a person: husband or wife | New: for each child with only that one parent, "Also Neha's parent", ticked |
| Add a person: mother or father | New: for each brother or sister with only the same one parent, "Also Rohan's parent", ticked |
| Person, Edit | New, for a child with one parent who has a husband or wife: "Mummy is also their parent", with an **Add** button |

## Rules

**Speed**
- A tap answers within a tenth of a second, even when the content is still coming.
- Anything a person changes themself shows at once on every tab. Only other people's changes can be up to 5 minutes late, and opening the app again always shows the latest.
- Chat asks for new messages as soon as it opens, so it is never 5 minutes behind.
- After signing out, or leaving a family, no page loaded earlier can be opened.

**Sample family**
- Only the sample changes. In real families a story being written or one that failed still says so, with "Try again", because there it is true.

**Approval**
- **The database enforces it, not page code.** Someone waiting is not a member, so every existing rule already keeps them out.
- The person who starts a family needs no approval. Everyone who has already joined stays.
- Two people may ask to be the same person. Approving one ends the other's request, and they are asked to choose again.
- A request lasts as long as its link: 14 days at most. Stopping invite links ends the requests made with them. So does anyone leaving or being removed, because that already stops every link (007).
- Rejecting asks "Are you sure?" first. A rejected person cannot ask again with the same link. To undo a mistake, stop the invite links and send a new one.
- At most 10 people can be waiting in one family.
- Someone new must say how they are related to one person. Approving adds their card, its ties and their membership together, or none of them.
- The tree may have changed while they waited. The ties are worked out again on approval, and if they no longer fit, the family is told why and nothing is saved. If the person they named was removed, the request ends and they are asked to choose again.
- A person has one request in a family. Asking again while waiting replaces it.
- The limit of 100 people counts when someone is approved.
- No email or notification is sent. The person asking tells the family, as the page says.
- Approving gives everything joining gives today, the whole chat included. The Approve question says so.

**Unlinking**
- It asks first, and says what happens: "This account can no longer open the family until someone approves it again. Saarim and Saarim’s stories stay in the tree."
- Only the tie between the account and the card goes. The card, its relatives and its stories stay, and the name can be chosen again at once.
- Unlike "Remove", it does not stop invite links, because the person needs one to come back. They must be approved again like anyone else.
- **Chat messages sent under the wrong name stay under that name.** The question says so, and the sender can delete their own first.
- The only member left cannot unlink themself, as with leaving. If whoever joined first unlinks themself, the next person looks after the family, and the question says who.

**Same name**
- What was typed as name or as "Family calls them" is compared with both for everyone in the tree, ignoring capitals and extra spaces.
- Only the same spelling is caught: "Sarim" does not match "Saarim". The tree on the join page and the family's own look are the second check.

**Parents**
- Ticked boxes are saved together with the new person, so the tree never shows half of it.
- Nobody gets more than two parents.
- Unticking one child does not change the others.
- Once both are connected, the tree draws the child hanging from between the couple, as it does today.
- Anyone in the family can add the missing parent, like any other correction to the tree.

## How it is built

No new dependency.

**Speed,** in this order, measuring after each step:
1. A `loading.tsx` for the tabs. Next.js can then load the outline ahead and show it on the tap. Today there is none, so it waits for the whole page.
2. `components/Dock.tsx` loads the other tabs in full, once, when the app opens: `router.prefetch(href, { kind: "full" })`. Next.js keeps them for 5 minutes. Not `prefetch={true}` on the links, which would load all of them again after every refresh, and an open chat refreshes with each new message.
3. The question pictures (about 600 KB each) are checked with the server again on every visit. A cache rule in `netlify.toml` lets the browser keep them. A changed picture then needs a new file name.
4. Measure a real family's tabs. If content still takes over a second, look at how far Netlify's server is from the database in Mumbai, and at the chat, which asks the database four times in a row. Write the finding here before changing either.

**Record page:** `components/Recorder.tsx` and its CSS. The heading change is only here, not on the join page.

**Sample family:** remove `dukaan` and `school` from `lib/sample-stories.ts`, and the pretend "Try again" in `components/StoryRow.tsx`, which nothing uses after that.

**Parents**
- `lib/relations.ts` works out whom to ask about for all three cases, and takes the list of people ticked instead of one yes or no. `components/Start.tsx` shows the boxes and `app/actions.ts` passes them on. `add_person` in the database already accepts several ties at once, so this part needs no SQL.
- Mending an existing child does: a function `add_parent` in `supabase/approve.sql`, for members only. It refuses a third parent, and anyone who is not the husband or wife of the first. `components/EditPerson.tsx` calls it.
- `components/Tree.tsx` does not change.

**Approval**
- `supabase/approve.sql`: a table `join_requests` (family, account, link, language, when, rejected, and either the person chosen or a new name with the relation, whose, and the boxes ticked), which nobody can read directly. Functions `ask_to_join`, `waiting` (members only, with the email), and `answer_request`. `read_invite` also says whether the caller is waiting or rejected, and after sign-in gives everyone's names and the ties, and who can still be chosen. It stops giving birth years, so it also applies the rule that under-13s cannot be chosen. `lib/people.ts` keeps its copy for the chat.
- **It removes `accept_invite`.** Left in place, it would let someone join without approval.
- The language chosen while joining is kept with the request and saved on approval.
- Someone new uses the same `linksFor` as "Add a person". The form's relation fields move out of `components/Start.tsx` into `components/Related.tsx` so both pages share them. The join page reuses `components/Tree.tsx`, with cards that do not open anything.
- `answer_request` can also approve a new person as an existing card that nobody has taken.
- Unlinking: a function `unlink_member` in `supabase/approve.sql`, which itself checks who may. `components/EditPerson.tsx` calls it. "Remove" and "Leave" under "Manage family" stay as they are.
- The name check is one small function in `lib/people.ts`, with tests, used by the join page and the Family page. It only warns, so the database does not repeat it.
- This replaces "someone who is not listed is told to ask" in 003.
- `lib/family.ts` loads who is waiting, together with its other reads. `app/actions.ts`, `components/Join.tsx`, `components/Dock.tsx` and the Family page do the rest.
- `scripts/backup.ts`: nothing to add. A lost request can be made again.
- `scripts/journeys/` and `supabase/privacy-test.sql` join with `accept_invite` today and must ask and approve instead.

**Known traps**
- Next.js loads tabs ahead only in a production build. Test with `npm run build` and `npm start`, never `npm run dev`.
- Until now every tab came fresh on each visit, so a write that forgot to clear old pages went unnoticed. Check every action in `app/actions.ts`.
- The menu lives in the layout, which is not loaded again when tabs change. The dot appears when the app opens or the page refreshes.

## Acceptance criteria

**Speed**
- [ ] A1. On the live site, in a real family, 10 tab switches in a row on a laptop and on a phone: the tapped tab lights up and the page changes within 0.1 seconds every time
- [ ] A2. Within 5 minutes of opening the app, a tab's content shows within 0.3 seconds. The times before and after are written here
- [ ] A3. A new story, an edited person, a changed question and a changed language each show at once on every tab for the person who made the change
- [ ] A4. A message sent by someone else shows when chat is opened, without waiting 5 seconds
- [ ] A5. After signing out, tapping back or a tab shows nothing of the family

**Record page**
- [ ] A6. At 1280 × 720, 1366 × 768 and 1440 × 780, the whole button and "Tap to Record" are above the menu without scrolling, with 11 people to choose from
- [ ] A7. At 375px, choosing a speaker and agreeing brings the whole button into view above the menu
- [ ] A8. Tapping too early says what is missing, moves there, and never starts the microphone

**Sample family**
- [ ] A9. No sample page shows an unfinished or failed story. A real failed story still shows "Try again"

**Parents**
- [ ] A10. Child then wife, wife then child, and mother then brother then father all end with each child connected to both parents, on the tree and after reopening the app
- [ ] A11. An unticked child stays with one parent, and the others get both
- [ ] A12. A child already in the tree with one parent gets the second with one tap, also when that child has joined

**Approval**
- [ ] A13. Someone who asked sees the waiting page and can open nothing in the family. After a yes they are in, in the language they chose
- [ ] A14. Someone not in the tree sees it, adds themself as the wife of a member, and after a yes appears beside them and is in. Before the yes, or after a no, no card exists
- [ ] A15. The join page and what the server sends it hold no birth years, stories or messages
- [ ] A16. Any member can approve or reject, and sees the email. A rejected person cannot ask again with the same link
- [ ] A17. Of two people asking as the same person, only one gets in
- [ ] A18. Stopping the links ends open requests
- [ ] A19. Someone who joined as the wrong person unlinks, chooses again and is approved. The real person can then join as the freed card, and its place in the tree and stories are unchanged
- [ ] A20. Whoever joined first can unlink someone else, and other members see no such button. An unlinked account can open nothing in the family
- [ ] A21. Typing " saarim " when Saarim is in the tree shows the warning. "Yes, that is me" makes no second card, and "No, someone else" still works
- [ ] A22. The family sees the same warning, and "It is the same Saarim" lets them in on the existing card
- [ ] A23. The privacy test passes: nobody can approve themself, answer for or list requests in another family, join without approval, add a parent in another family, or unlink anyone but themself unless they joined first, and a signed-out visitor can do none of it

**Everything**
- [ ] A24. Every changed screen fits at 375px and 1280px, and works by keyboard
- [ ] A25. It works on the live site

## Checked so far

Boxes stay empty until they work on the real services. On 29 Dec 2026, on a computer with pretend services:

- **A3 to A18 pass** in Chrome (`scripts/journeys/feedback.mjs`, `families.mjs`, `language.mjs`). For A3 an edited name was tried here; the other journeys cover stories, questions and language. All the older journeys still pass.
- **A1 and A2:** with every answer from the server delayed by 0.7 seconds, six tab switches each showed the lit tab and the content within 15 ms. Before this, each would have waited the full delay.
- **A19:** the privacy test has 126 lines, all PASS on a throwaway database and, as the owner reported, on the live one.
- **A20:** the changed screens fit at 375px and 1280px. By keyboard, only the jump to a missing answer on the Record page was tried.

**Not checked:** the live site, a real family's tab times (step 4 of Speed), whether Netlify applies the cache rule, real phones, and Netlify's credit use.

## Left out

Email or phone notifications of a request, several people having to agree, approving on behalf of one branch of the family, roles, showing pages without internet, removing a wrong parent (remove the person and add them again, as in 003), letting someone join without saying how they are related, joining two cards already made for the same person, moving chat messages to another name, catching names spelled differently, and new sample stories for Nana and Nani.
