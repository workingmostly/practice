# Practice for iPhone and iPad

A coach's practice in their pocket, or on an iPad in the gym. It does what's worth doing on a phone, between sessions and during them, and leaves the rest to the web.

| In the app | On the web only |
|---|---|
| How the practice is doing, what's coming up and new enquiries | Building and editing plans, day by day |
| Training a client: their workout or run, set by set, saved to their record | Building a plan from nothing |
| Plans: start one from a template, give it to clients, see what's in it | Making templates |
| Reading and answering enquiries, turning them into clients | Content and guides |
| Clients: contact, notes, status, plans as they see them, logged workouts | Designing the profile, qualifications, its address, and waivers |
| Calendar: add, change and cancel events, and connect or disconnect Google Calendar | The practice's settings, other integrations, import and team |
| The profile: photo, words, tags, services, links, the enquiry form, whether it's live, a preview, and asking to be verified | Service names and prices |
| Check-in notes, saved as you type | Refunds and payment settings |
| Requesting payments, reminders, marking as paid | |
| The subscription: going Pro, seats, card and invoices | |
| Locking the app with Face ID | |
| Connecting Claude, and asking it or ChatGPT about the practice | Connecting ChatGPT, on its own website |
| Contacting support and sending feedback | |
| Light, dark or the same as the phone | |
| Notifications and reminders | Emails about the same things |

## Running it

Open `Practice.xcodeproj` in Xcode 27 and press Run. It needs iOS 26.1 or later. The first time, Xcode fetches the one library it uses, [Stripe's](https://github.com/stripe/stripe-ios-spm) (about 71 MB), at the version the project names.

- **In the simulator** it talks to `localhost:3000`, so start `apps/app` first. That uses whatever database `apps/app/.env.local` points to.
- **On an iPhone or iPad, or in a release build,** it talks to `app.ourpractice.co`. To run it on one, plug it in and choose it in Xcode.
- `-server http://localhost:3100` as a launch argument points it somewhere else (debug builds only).

Coaches sign in with Google, or with a code sent to the email address they use on the web, however they signed up. On the phone, the button in that email signs them in too (`/auth/app`, which opens the app because of `Practice.entitlements` and the server's `apple-app-site-association`). `apple-review@ourpractice.co` has a password instead, because Apple's reviewers can't open an inbox.

> Apple's rules (4.8) want an app on the App Store that offers Google to offer a sign-in that can hide the person's email address too, such as Sign in with Apple. Add that before the app goes there.

## Sending a build to TestFlight

Deploy any change to `/api/phone` first. Then, from this folder:

```bash
xcodebuild -project Practice.xcodeproj -scheme Practice -destination "generic/platform=iOS" -archivePath /tmp/Practice.xcarchive -allowProvisioningUpdates archive
```

```bash
xcodebuild -exportArchive -archivePath /tmp/Practice.xcarchive -exportOptionsPlist ExportOptions.plist -exportPath /tmp/Practice -allowProvisioningUpdates
```

The second signs it, gives it the next build number and uploads it. `PrivacyInfo.xcprivacy` says what the app collects: keep it right when that changes.

## How it's put together

- `Core` holds the session (in the Keychain), requests, and what the server sends.
- `Design` holds colours, type and the parts screens share.
- `Screens` has a file for each part of the app.

**Getting around.** There are three tabs, Home, Inbox and Calendar, with search beside them: it looks through everything kept on the phone. The plus at the top of Home adds anything, and other pages have their own for what they list. Clients, billing, training and nutrition are the tiles on Home, settings is the cog, and the picture opposite opens a menu with the coach's profile, AI assistants, the web app, help, support and feedback. That menu is drawn by the app (`Screens/PracticeMenu.swift`), because iOS's own grow out of their button and would cover the picture. The enquiry form is part of the profile (`Screens/ProfileScreen.swift`), and opens from the top of the Inbox too. Preview shows the real page from the website, `/p/<handle>/preview`, which opens only with the coach's token and sends nothing. Every place the app can go is a `Route`, and `AppModel.push` goes there. Inside clients, billing, training or nutrition (an `Area`) the tabs make way for a search of just that list, and a workout that’s under way sits above it. The calendar shows a day or a week (`HoursView`, with one date or seven), keeps to whichever was used last, and the month at the top goes back to today.

**On an iPad** it does the same things with more room (`App/Desk.swift`). The tabs become a rail down the left, with search still floating at the bottom right. The rail also has the practice menu, settings and any workout under way. A list stays put while what's opened from it shows beside it: `AppModel.left(in:)` says how much of the path is the list. The calendar starts on the week, and the workout player shows the exercises, the sets and how to do them all at once. A window too narrow for that, side by side with another app, gets the iPhone's layout.

- From a list, open things with `AppModel.show`, which replaces what's beside it. `push` goes further in.
- To close a page whose thing has gone, call `AppModel.leave(route)`, not `dismiss()`, which would close the list too.
- Try new screens upright, on their side and in a narrow window.

**Without a connection.** Everything the app loads is kept on the phone (`Core/Vault.swift`), and it opens from there. `Core/Sync.swift` tops that up in the background through `/api/phone/many`, so plans, exercise guides and the calendar are there before they're needed. A change that can wait is made on the phone straight away (`Core/Edits.swift`), queued (`Core/Outbox.swift`) and sent, in order, when there's a connection.

- New things get their id on the phone, so sending one twice saves it once.
- If notes changed on the web in the meantime, both versions are kept.
- A change the server refuses stays in To sync, with the reason, until the coach tries again or removes it.
- Signing out clears the phone. If the server ends the session, only unsent changes stay, for the same coach to sign back in to.
- These need a connection: signing in, adding a client or changing their status, requesting or voiding a payment, making or giving out plans, making the profile live, changing its photo, previewing it or asking to be verified, and anything about the subscription. `Change.canWait` decides.

To try it, point `-server` at a port nothing is listening on.

**Notifications** come from two places, and Settings has a switch for each kind.

- Reminders are set on the phone from what's kept there, so they arrive with no signal (`Core/Reminders.swift`): before events, the morning after a payment was due, and when a rest ends. They're set again whenever the calendar or payments change.
- Things that happen, like a new enquiry, are sent through Apple by `apps/app/src/lib/apns.ts`. They're the same ones the website sends to browsers, from `tell()`, with the same choices. They never include health details or anything a client wrote.
- When something changes on the web or in Google Calendar, the server also has the app quietly fetch it, so reminders are for the right time.
- The server needs `APNS_KEY_ID`, `APNS_TEAM_ID` and `APNS_PRIVATE_KEY`. Without them everything but the reminders is off.

`xcrun simctl push` shows one in the simulator, with `"open": "inbox/<id>"` beside `aps` for what tapping it opens. It can't do the quiet kind.

**The lock** (`Core/Lock.swift`) asks for Face ID, Touch ID or the phone's passcode, whichever it has. It's off until the coach turns it on in Settings, which takes the same proof. It covers everything, in a window of its own, whenever the app isn't in front, and nothing of the practice is drawn before the first unlock. It guards the screen only: the coach stays signed in, and reminders and syncing carry on. Try it with Features → Face ID in the simulator.

**Google** is asked in iOS's own sign-in window, for signing in (`Core/Account.swift`) and for connecting the calendar (`Screens/GoogleScreen.swift`). Google only sends people back to addresses it knows, so both return to the website's (`/auth/callback` and `/api/google/callback`), which pass them on to `co.ourpractice.app://back` without using the code. The app checks it's the trip it started, then finishes it. On the Calendar tab, a strip under the week offers to connect; once it's connected or dismissed, there's a button beside the plus.

**The subscription** is the website's, through `/api/phone/subscription`. The app sends how many seats the coach wants in all, with the price it showed, so asking twice can't charge twice and nobody pays a price they haven't seen. Cards are typed into Stripe's own field, inside our pages (`Core/Till.swift`), and go from there to Stripe: neither the app nor our server ever has the number. The server starts the plan unpaid and gives the app what it needs to pay for it, and a plan only counts once Stripe says it's paid. If the bank wants to check it's them, that shows over the app. Only billing details, for the address and VAT number, is still Stripe's own page. Apple Pay isn't there yet: it needs a merchant ID from Apple.

> Apple's rules (3.1.1) want seats sold in an app on the App Store to go through Apple's in-app purchase, except in the US. So before the app goes on the App Store, or to testers from outside the team, `SeatsForm.go()` and `SubscriptionScreen` have to use in-app purchase, or leave buying to the web. Don't hide the payment from Apple's reviewers.

**AI assistants** (`Screens/AssistantsScreen.swift`) use the website's connection, through `/api/phone/ai`. Connect opens Claude's own form for adding a connector, filled in: [that link is documented](https://claude.com/docs/connectors/building/directory-vs-custom), and Claude's app opens it if it's on the phone. ChatGPT only takes new ones on its website, so the app shows the steps.

**The workout player** (`Core/Workout.swift`, `Screens/WorkoutScreen.swift`) follows the website's: the same rests, supersets and run timings. A workout is saved on the phone after every change, so it survives the app closing or losing signal, and is over after 12 hours. Exercise pictures are the website's own, sent as shapes and drawn by `Design/Figure.swift`.

The server side is `/api/phone` in `apps/app`. Each route calls the same functions the website does, as the signed-in coach, so the same rules apply to both. `apps/app/src/lib/phone.ts` explains how.

**Old versions stay on phones for months.** Add to what a route sends back freely, but don't rename or remove anything.
