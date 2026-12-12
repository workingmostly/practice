# Roster: notes to go with the new site

These notes cover what the page now says, the questions I need you to answer, what changed from your brief and how to undo any of it, what the first version of the product should be, how to pitch it to coaches, and how the page was checked.

Two kinds of evidence sit behind them, and they are not equal:

- **Real research.** 617 coach reviews of five coaching platforms, 3,024 app-store reviews, and the public pricing and developer pages of Hevy, Strong, Stripe and twelve rival products, all read on 8 December 2026. The sample leans towards the US.
- **Simulated readers.** AI personas playing a strength coach, a physique coach and a hybrid coach judged three pitches, then read the finished page cold, before and after the last round of fixes. They are useful for catching confusion. They are not evidence that coaches want this. Only real coaches can tell you that.

## 1. What the page now says

In order, the page makes ten claims. Each one is something a coach can agree or disagree with, which is what makes the page usable as a test.

| Section | The claim |
| --- | --- |
| Hero | One client list runs payments, check-ins and programmes. Your clients keep the apps they already use. It is not built yet. |
| The workspace | Seven jobs of a coach's week sit on one client record. |
| What comes back | You still see what clients did: sessions from Hevy, and a weekly check-in from everyone. |
| Delivery | One block goes to each client's tracker. Only Hevy is automatic, and the page says so. |
| For clients | No new app, no new password, no new place to log. |
| Pricing | £2 a month per active client, never more than £100, 30 days free. |
| What you get | What is in version 1, what is not our job, and who it is probably not for. |
| After version 1 | An assistant that drafts for approval, and a self-serve tier under the coach's brand. |
| Questions | Twelve objections, answered plainly. |
| Early access | An email, then about two minutes of questions about how they coach. |

The hero carries a working demo with sample data: three saved views, a client panel with actions, and the command palette. It is labelled as a design preview of a fictional business.

## 2. Questions for you

Ordered by how much the answer changes the page or the build. For each I say what I assumed so that nothing waits on you.

1. **Should version 1 read logged sessions back from Hevy?** Your brief ruled out automatic adherence tracking. The research says seeing what clients lifted is the benefit strength coaches praise most in rival tools, and Hevy's developer terms now allow showing workout data to a coach when the client agrees. I assumed yes, with no adherence score. One switch turns it off.
2. **How much of the business are you willing to rest on Hevy's approval?** An app that Hevy has not reviewed can connect 10 Hevy accounts in total, across all coaches. The review is at Hevy's discretion, and its form asks you to confirm you are not building a competing product, while Hevy sells Hevy Coach. Do you have a contact there? I assumed you apply as early as possible and that the page must stay honest if the answer is no.
3. **What is the price shape?** Flat £2 is among the cheapest options under 20 clients and the dearest on the market at 100. Every rival's price per client falls with size. I assumed a £100 monthly cap. The alternatives are a taper, or the first three clients free.
4. **Will Roster ever take a percentage of payments?** Coaches reject a platform cut on top of card fees, and the closest rival on the business side advertises 0% commission. The page stays silent until you decide. If the answer is never, one switch adds the promise in three places.
5. **Who is the first coach?** I assumed UK, online or hybrid, strength or physique, roughly 10 to 30 clients, clients logging in more than one place, running on Sheets, a payment link and WhatsApp. If your first coaches are different, the page order should change.
6. **Do you want to be named on the page?** "Can I trust a new tool with my business?" is one of the main objections, and a named founder who has already shipped an app answers it better than any copy. This also decides whether the page mentions Macro (see section 3).
7. **Where should early-access answers go?** I have not put any address into the site. Give me an email address or a form endpoint and I will connect it.
8. **What happens to clients who already pay through a coach's Stripe subscription?** If a coach must set every subscription up again, moving billing is a big ask. Reading existing subscriptions from their Stripe account would remove that. Is that in scope?
9. **Bank transfer and cash.** Many UK coaches take bank transfer. The page now says version 1 tracks Stripe payments only, and that a client who pays another way can still be on the list. Should version 1 let a coach mark a client as paid? The form asks coaches how they are paid.
10. **Is 30 days the right trial?** Your placeholder was 14. Four rivals give 30 days with no card, and 14 days cannot cover one training block.
11. **Is the UK the first market?** I assumed yes: pounds and British spelling. One switch gives dollars and American spelling.
12. **The name.** "Roster" is not a word coaches use for their client list (2 of 617 reviews, against "clients" in 496). It is fine as a name. No trademark or domain check has been done.
13. **When do you expect to start building, and with whom?** The page tells coaches they will hear from you when a place opens. How long that wait is affects what you should promise on a call.

## 3. What changed from your brief, and how to undo it

Settings live at the top of `app.js` in a block called `CONFIG`. Changing one value and saving is the whole job.

| Your brief | The page now | Why | To undo |
| --- | --- | --- | --- |
| The site presents the product as live, with "Log in" and "Start for free" | "Get early access", and "Not built yet" in the hero | Your own rule for the real build. Coaches who find out later stop trusting everything else | `stage: 'live'` |
| Supporting line: "Clients, payments, check-ins, calls and programs in one fast workspace. It works with the apps your clients already use." | "Run payments, check-ins and programmes from one client list. Your clients keep the apps they already use." | The original has the same shape as a rival's subhead, and the new line puts your real difference in the first screen | Replace one paragraph in the hero |
| Sessions are assumed done. No automatic adherence tracking | Sessions logged in Hevy are read back. New section "You see what they did." Marking a missed session stays, as you had it | See question 1 | `readBackFromHevy: false` |
| £2 per client, no cap | £2 per client, never more than £100 a month | See question 3 | `monthlyCap: 0` |
| 14 days free | 30 days free | See question 10 | `trialDays: 14` |
| "program" | "programme" | UK first | `spelling: 'us'` |
| Navigation: Product, Delivery, For clients, Pricing, FAQ | "What you see" added after Product | "How do I see what they did?" was the first thing both simulated coaches went looking for | Delete one link in the navigation |
| Labels: Push, Guided setup, Share, Targets | Automatic, Guided setup, Link and PDF, Targets card | "Push" and "Share" read as jargon. Each route also states its catch | Edit four labels |
| Calls tile: "Booked from your calendar." | "Booked straight into your calendar." | Roster adds the call to the coach's Google Calendar. It does not read the calendar, which needs far more access from Google | Edit one heading |
| Macro listed among the apps | Macro hidden until you decide, so the strip shows nine apps | Listing your own app among independent ones, unlabelled, on a page that sells honesty is a risk. Saying it is yours is your call | `discloseMacro: true` shows Macro with a line saying the founder makes it |
| Hevy: each client needs Hevy Pro and pastes a key | The client signs in with Hevy once and approves access. Free Hevy holds four routines. Hevy's review is disclosed | Hevy moved to sign-in with approval. The key route breaks its rules | None. The old wording is no longer true |
| Strong: no way to share a routine | Guided setup page, plus the option to attach a Strong share link | Strong has share links. What they carry needs a test on a phone | None |
| Failed payments are "chased" | Stripe retries, and Roster emails the client a link to update the card | Stripe's own emails to customers are off by default, so Roster has to send one | None |
| "Live today / On the roadmap / Not our job" | "In version 1 / Not our job / Probably not for you". The roadmap has its own section straight after | Nothing is live. Telling the all-Hevy coach to stay with Hevy Coach costs nothing and earns trust | Delete the "Probably not for you" block |
| Four questions | Twelve | The research found fourteen objections. The page answers the ones a coach raises first | Delete any |
| Sign-up screen with a Google button, work email and business name | "Email", then eight short questions and two optional boxes | The answers are how the page helps decide version 1. Many coaches use a personal address, so the field no longer says "work" | None |
| No comparison with rivals | "Where we are not the cheapest", and a field for what the coach pays now | Coaches will compare anyway | Delete the paragraph |
| Headings at about -0.04em letter-spacing | The two largest headings are set looser, at about -0.027em | At your value the letters touched at large sizes | Two lines in `styles.css` (`.h-hero`, `.h-closing`) |
| The line grid on every dark surface | The footer is solid, and the grid is fainter where small text sits on it | Grid lines ran through small text and made it harder to read | Ask me and I will restore it |

**Kept exactly as you wrote them**, although simulated coaches questioned some: the headline, the closing line, six of the seven tile headings, "Your clients keep their apps.", "Your clients install nothing new.", "Pay per client. Price it into every package.", "Questions coaches ask first.", the command palette tile, the section order and the roadmap section. Phrases the simulated coaches said they would not use themselves: "a proper home", "real coaches", "workspace". Worth listening for when real coaches read it.

### Promises the page makes that your brief did not

Each of these became a commitment the moment a coach could read it. Tell me which are wrong and I will take them out.

| The page says | Where | What it commits you to |
| --- | --- | --- |
| "Active means on your list and not paused or archived. You decide who that is." | Pricing | Coaches control their own bill. Your brief left this definition open |
| Plans can be monthly, every four weeks or per block, each on the client's own date | Payments tile, FAQ | Three billing rhythms in version 1, not one |
| "Version 1 tracks payments made through Stripe." A client who pays by bank transfer or cash can still be on the list | FAQ | No "mark as paid" in version 1 (question 9) |
| Payouts follow the coach's own Stripe schedule, and refunds stay in their Stripe account | FAQ | Coaches connect a Stripe account they own and control. This rules out holding their money yourself |
| Bring clients in from a spreadsheet. Export clients, check-in answers, photos, programmes and payment records | Scope, FAQ | An import and a full export in version 1 |
| A share link records when the client opened it | Delivery, "Link and PDF" | Open tracking on shared blocks |
| A Hevy client's routines are updated each week of the block | Delivery, "Week 4 is next, on Monday" | A weekly send, not one send per block |
| The targets card shows grams and the nearest 5% split, and updates when targets change | Delivery, "Targets card" | Two formats on one card |
| Clients stay signed in on their phone after the first emailed code, and the coach's business name is at the top of their page | For clients | Long sessions on the client's page, and light branding |
| Clients agree to share check-in data when they accept the invite. A coach can export or delete a client's data at any time | FAQ | A consent step in the invite, and deletion on request |
| Roster does not read or store WhatsApp chats. A coach with a WhatsApp Business number can keep client chats there | FAQ | Nothing to build. It must stay true |
| "We only use your email to contact you about Roster, and you can ask us to delete it at any time." | Sign-up | No newsletters or sharing, and a way to delete on request |
| "You hear from us when a place opens. Before that, only if you ask for a call." | Sign-up | No emails to the list in the meantime |
| "App limits checked in December 2026." | Delivery | Someone re-checks Hevy, Strong and MyFitnessPal limits before each big send to coaches |

The page also carries a line that asks search engines not to list it while the name is a working name. Remove that line at launch.

## 4. What the research changed

1. **Hevy now has a developer platform.** Clients connect by signing in and approving access. Sending routines and reading finished sessions are both possible. Until Hevy reviews the app, it works for 10 accounts in total.
2. **Hevy Coach is the closest rival for an all-Hevy coach, and it is good.** $25 a month for up to 10 clients, $50 to 25, $90 to 50, $160 to 100, a 30-day trial and free Hevy Pro for every client. It has no payments, check-in forms or nutrition, and it only serves clients on Hevy. Your brief's "free for up to 3 clients" was not on its pricing page.
3. **Kahunas is the closest rival on the business side and was missing from your table.** Price per client that falls with size, 0% commission through the coach's own Stripe, check-ins compared with last week, and a client app with no app-store install.
4. **"Cheap" only holds under about 20 clients.** That is why the page never says it.
5. **The forced app is the client's complaint, not the coach's.** Coaches complain about price jumps, bugs, slow programme builders and weak phone apps, and they praise "everything in one place". They feel the forced app second-hand, as clients leaving and as embarrassment. The page pitches it that way.
6. **A routine in Hevy or Strong holds one prescription.** A block that changes week to week needs a weekly update, so the page shows "Week 4 is next, on Monday" and not a whole block sent at once.
7. **Free plans are small.** Free Hevy holds four routines and free Strong holds three templates. MyFitnessPal's free plan takes macros as percentages in steps of five, not grams.
8. **WhatsApp and Loom barely appear in the reviews** (2 and 0 mentions in 617). The sample is mostly American, so this is unproven for the UK, not disproved. The form's open question will show what coaches really run on.

## 5. The MVP

### What the page commits you to

The "In version 1" list has fourteen lines. Before you build them, the page itself can tell you which ones matter. Each question on the early-access form tests one assumption.

| Question on the form | What it tests | What to do with the answers |
| --- | --- | --- |
| How many clients do you coach right now? | Who is answering | Read every other answer by size. The coach with 6 to 30 clients is the one the page is written for |
| Where do your clients log training? Then, if they tick more than one: which do most of them use? | Whether mixed rosters are common | If most coaches tick one place, lead with the business side and move "keep their apps" down. If most tick Hevy, Hevy's approval decides your timeline. If Strong is common, test Strong's share links first |
| Where do they track food? | Whether a targets card is enough | If MyFitnessPal leads, the percentage split matters. If "a coaching platform's app" leads, those coaches lose a food diary by moving |
| How do your clients pay you now? | Whether billing will move | If bank transfer is common, "mark as paid" joins version 1 |
| Which part of your week would you hand over first? | Build order | Build the top answer first |
| Roster has no workout logger, chat or branded app of its own. Which would you miss most? | Which omission costs you most | If "seeing every logged set and rep" leads, reading sessions back is not optional. If "an app with my brand on it" leads, the client's page needs more of the coach's brand |
| £2 a month for each active client, never more than £100, is... | Price | If a third or more say a stretch or too much, taper the price or give the first clients free |
| Would you go further? A 20-minute call, or paying £2 a client to use version 1 early | Demand with some commitment | The number who say yes to paying is the only figure here that predicts revenue |
| What do you run your business on today, and what annoys you about it? | Their own words | Use their phrases in the next version of the page |

Once the form is connected (question 7), three things make the answers easier to read. Each answer records which button on the page the coach pressed. It records the version of the page they saw, so on a normal web address you can send some coaches `?price=3` or `?free=3&cap=0` and compare. And if they used the pricing calculator, it records their client count, their fee and what they pay for software now. The email is saved as soon as they press Continue, so a coach who skips the questions is still on the list.

### The five riskiest assumptions

1. Enough coaches have clients logging in several places, and it bothers them enough to pick a tool for it.
2. Coaches will move billing and check-ins into a new tool from someone they do not know.
3. Hevy approves an app that overlaps with Hevy Coach.
4. A weekly check-in, plus Hevy sessions, is enough visibility for strength coaches.
5. £2 a client with a cap reads as fair.

### The three cheapest tests, in order

1. **Send the page to about 30 coaches** and count: how many give an email, how many tick more than one place where clients log, how many would pay to use version 1 early. Start with the coaches you have already spoken to. My rule of thumb, which is a judgement and not a finding: fewer than 3 of 30 willing to pay means keep talking before building, and 5 or more means build.
2. **Settle the two platform questions this week.** Register a developer app with Hevy, send a routine to your own account and read a session back, then apply for review. The form needs a privacy page and a terms page. On the same day, build a template in your own Strong app, share it to a second phone and see whether sets, reps and weights arrive.
3. **Run three to five coaches by hand for four weeks** with a forms tool, their own Stripe and setup pages you make yourself, and charge for it. You will learn what the client list has to show before writing it.

### The pilot build

The smallest product that makes the page true for the first ten coaches:

1. Coach sign-in, clients, the client list with its three saved views, a client page with a timeline and notes. The list, the client page and the review queue must work at phone width.
2. One scheduled check-in per client with your questions and theirs, photos, one reminder, a review queue with last week beside this week.
3. Payments on the coach's own Stripe account: monthly and four-weekly subscriptions, a one-off invoice, a failed-payment flag, and Roster's own email asking the client to update their card.
4. The client's page: an invite, a code by email, and they stay signed in.
5. The programme grid: duplicate, copy across weeks, last block's loads beside each lift, macro targets.
6. Delivery with a record of every send: a link that prints, a Strong setup page with room for a share link, a targets card in grams and the nearest 5% split, and Hevy within the 10-account limit.
7. Import from a spreadsheet, and a full export.

**Not needed for the pilot:** signing in to Google Calendar (a call can be a date, a pasted link and an add-to-calendar link), the command palette, generated PDFs, charts, per-block billing, client self-cancel, teams, and anything with AI.

**Suggested change to your build order:** your brief builds payments before check-ins. Check-ins are cheaper to build, they carry the answer to "how do I see what they did", and they are where Hevy Coach is weakest. I would build them first, unless the form says coaches would hand over payments first.

## 6. The pitch

**One line.** Run payments, check-ins and programmes from one client list. Your clients keep the apps they already use.

**Said out loud.** "It's the business side of coaching in one place, and your clients don't have to move apps."

**A first message to a coach.**

> Quick one. I'm building a tool for coaches whose clients log all over the place: Hevy, Strong, a spreadsheet. One client list for payments, check-ins and programmes, and clients keep whatever they already use. It isn't built yet. Would you look at the page for two minutes and tell me what's wrong with it?

Asking what is wrong gets more replies and better ones than asking what they think.

**The question that qualifies a coach.** "What do your clients log their training in?" If the answer is "all in Hevy", they are Hevy Coach's customer and the page tells them so. If it is "a mix", or "my platform's app, and they moan about it", keep talking.

**What to lead with, by coach.**

| Coach | Lead with |
| --- | --- |
| Strength, clients on Hevy and Strong | You see what they lifted, and nobody has to change app |
| Physique, heavy on check-ins | Sunday's check-ins in one queue with last week beside them, and failed cards chased for you |
| Hybrid, on the gym floor | It runs in your phone's browser between sessions |
| Paying for a platform by tier | Client 21 costs £2, and the bill stops at £100 |

**What not to say.** Cheap. All-in-one. AI. Partner or integration, about any app. On Hevy, say "built on Hevy's public API, as Hevy approves access".

**A 20-minute call.** Five questions, then the page.

1. Walk me through your last check-in day, start to finish.
2. When did a payment last fail or arrive late, and how did you find out?
3. Where do your clients log, and how does a new block reach each of them?
4. What have you tried and dropped, and why?
5. If this existed next month, what would stop you moving one client onto it?

Then show the page and ask what is missing. Ask for the paid pilot at the end, with a price.

## 7. Suggestions I did not make without you

1. **A founder note with your name and face**, near the closing section. It answers the trust objection, and it is the natural place to say that you make Macro. The settings `founderName` and `founderLine` already add "Built by" to the footer and a "Who is building this?" question.
2. **A commitments strip in pricing**: monthly billing, cancel any time, a price held for early coaches, export any time. Each is a promise only you can make.
3. **A privacy page and a terms page** before the form collects a single email. UK law requires the first, and Hevy's review asks for both. Tell me the legal entity and I will draft them in plain English.
4. **"Mark as paid"** for bank transfer and cash, if the form shows it is needed.
5. **Official app icons** only once each company allows it. Hevy offers a "Works with Hevy" badge to approved apps. Until then the page uses lettermarks. The `icons` setting takes the files when you have them.
6. **A founding offer** for the first coaches, such as a price held for a year, to turn "I'd join a pilot" into a yes.
7. **A 60-second screen recording of the demo** to send with the link. Coaches on a phone may watch before they read.

## 8. Before you send it to coaches

1. Decide where answers go (question 7). Until then the last screen of the form lists the coach's answers, says they have not been sent, and gives a button to copy them. That works for a handful of direct messages and no further.
2. Confirm or change the five defaults: Hevy read-back, the £100 cap, the 30-day trial, British spelling, Macro hidden.
3. Read the table of promises in section 3 and strike any you will not keep.
4. Put it on a normal web address. The link I have given you is private to you. I can deploy it when you say so.
5. Add the privacy page before connecting the form.
6. A link preview image is included as `og.png`. Chat apps need its full web address, so it has to be set once the site has a domain.

## 9. How the page was checked

- **Automated tests.** 257 scripted checks in Chromium covering the demo, the review queue, delivery tabs, the price calculator, the FAQ, navigation, the two-step form, its summary and copy button, Back and Forward, every URL setting, no-JavaScript, reduced motion, phone touch, and 20 screen widths from 320 to 2560 pixels. All passed on the last full run. A few small layout and wording edits came after that run.
- **The real viewer.** The page was opened in the same viewer as your private link: fonts load, no errors, links land under the bar, and the form and its copy button work.
- **Simulated coaches, before the last fixes.** A strength coach and a physique coach both said "maybe" and gave 5 out of 10 for passing it on.
- **Simulated physique coach, after the fixes.** "No", 3 out of 10. The reasons are business ones, not bugs: at 41 clients it costs £2 more than the all-in-one they use; check-ins with food averages typed in by the client feel weaker than their current app; there is no visible place to write a reply to a check-in; and their clients would have to leave the app they use now. Treat this as a hint about who the first coach is (question 5), not as evidence.
- **Not done.** A second round of independent reviewers was stopped by a usage limit. Only Chromium was tested, not Safari or Firefox. No real coach has seen the page.

### Known limits

- The sample business in the demo always shows pounds, whatever the currency setting.
- URL test settings such as `?price=3` work only on a normal web address, not in the private link.
- The form is in preview mode until an address or endpoint is set, so the private link cannot collect sign-ups.
- On very narrow phones (under about 375 pixels) the sample business name in the demo's top bar is cut off.
