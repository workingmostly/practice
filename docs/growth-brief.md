# Brief: product-led growth features

Practice grows mainly through the coaches who already use it: their public profiles, the plan links their clients open, and coaches recommending it to each other. This brief lists the growth features the app does not have yet, in priority order. Build them in this order, because 1 is what lets us measure the rest.

## Already done (do not rebuild)

- "Powered by Practice" and "Start your own" in the public profile footer (`components/profile/public-profile.tsx`).
- Share your profile button on Home (`components/home/copy-profile-link.tsx`).
- Setup checklist on Home (`lib/data/home.ts`).
- CSV import of clients (`importClients` in `app/(app)/clients/actions.ts`, dialog in `components/clients/add-client.tsx`).
- Invite-only sign-up with a waitlist and admin invites (`supabase/migrations/*waitlist*`, `*invite_only*`, `*platform_admins*`).

## Constraints

- Sign-up is invite-only. A trigger rejects anyone not on the waitlist with `invited_at` set. New features must work with that.
- Practice sends no emails today, and there is no client app. Client-facing surfaces are the public profile (`/p/[handle]`), the enquiry form on it, and the plan link (`/w/[token]`).
- Client-facing pages are the coach's brand. Practice branding there must be small and quiet, never ahead of the coach's own name.
- Practice does not bill coaches yet; pricing only exists on the marketing site. Anything that rewards coaches with free clients should store the credit now, so billing can honour it later.
- The marketing site is static HTML and JS in `apps/site` (`app.js` posts the waitlist form to `/api/waitlist`, which Vercel forwards to the app).

## 1. Know where sign-ups come from

Today the profile footer links to `https://www.ourpractice.co/?ref=profile#start`, but nothing reads `ref`, and `join_waitlist(p_email)` stores only `source = 'website'`.

- Links from Practice surfaces carry the source and the coach, e.g. `?ref=profile&via=<handle>` and `?ref=plan&via=<handle>`.
- The site keeps `ref`, `via` and any `utm_*` values (for the session, e.g. in sessionStorage) and sends them with the waitlist form.
- `/api/waitlist` and `join_waitlist` accept and store them: add `ref`, `via` (referring handle) and `utm` (jsonb) to `waitlist`, in a new migration.
- Show the source in the admin waitlist list.

**Done when:** joining the waitlist from a coach's profile footer stores `ref = 'profile'` and that coach's handle, and the admin page shows it.

## 2. Quiet Practice footer on the plan link

The plan link (`app/w/[token]/page.tsx`, `components/training/workout-player.tsx`) is the page clients open most, and it has no Practice mention.

- Add a small footer like the profile's: "Powered by Practice", linking to the site with `?ref=plan&via=<handle>`.
- Use the same muted style as the profile footer. It must not compete with the workout UI on phones.

**Done when:** every plan link shows the footer, and the link carries the coach's handle.

## 3. Coaches invite coaches

Coaches cannot invite anyone. Turning invites into something coaches give out makes invite-only a growth tool.

- Each coach gets a small number of invites (start with 3, set in one place).
- Add "Invite a coach" on Home and in Settings: enter an email, and Practice puts it on the waitlist with `invited_at` set, `source = 'coach_invite'` and `invited_by` (new column).
- Because Practice sends no email, show a ready-made message and link the coach can send themselves (share sheet on phones, copy on computers), like the profile share button.
- Show the coach who they've invited and whether each person has joined.
- Reward: when an invited coach signs up and adds their first client, the inviter gets one extra free client. Store this as a credit (e.g. `bonus_free_clients` on the practice) for billing to use later, and show it to the coach.

**Done when:** a coach can invite another coach, that person can sign up without admin help, and the inviter sees the invite and any credit earned.

## 4. A share kit for the profile

- **Share card:** generate an Open Graph image for `/p/[handle]` (e.g. `opengraph-image.tsx`) with the coach's photo, name and headline in Practice's style. Today it falls back to the logo.
- **QR code to download:** in the profile editor, let the coach download their profile QR as a PNG, for gym posters and business cards. (`components/profile/profile-qr.tsx` already draws one, but only for visitors.)
- **Bio link tip:** next to the share button, a short line suggesting the coach put the link in their Instagram bio, with a copy button.

**Done when:** pasting a profile link into WhatsApp or iMessage shows the coach's card, and a coach can download their QR code.

## 5. Testimonials on the profile

Profiles have no social proof, and better profiles mean more enquiries, which keeps coaches on Practice.

- The coach can add testimonials in the profile editor: quote, client's first name or initials, optional result (e.g. "Lost 8 kg in 12 weeks"), and order.
- Optional: a request link the coach sends to a client, which opens a small form. Submissions wait for the coach's approval before they appear.
- Show approved testimonials on the public profile.

**Done when:** a coach can add, approve, reorder and remove testimonials, and they show on their profile.

## 6. Nudges at the right moment

Prompt sharing and inviting just after something good happens, once each and easy to dismiss:

- First enquiry received: "Your profile is working. Share it again?"
- Fifth active client, or first payment received: "Know a coach who'd like this? You have N invites."
- Remember dismissals per coach, so each prompt shows only once.

**Done when:** each prompt appears once at its moment and never again after it's dismissed or used.

## 7. Help with switching

CSV import of clients works, but coaches coming from another tool have to work out how to export.

- In the import dialog, add "Coming from…" options: Trainerize, TrueCoach, Everfit, Hevy Coach, a spreadsheet. Each shows short steps for exporting a CSV from that tool.
- Map those tools' usual column names automatically, and let the coach fix any column that doesn't match.
- Add an "Or we'll move you" option that records a request (e.g. a row the admin page lists), so Practice can migrate the coach by hand.

**Done when:** a coach picks their old tool, follows the steps, and imports without renaming columns by hand.

## Later (not in this round)

- **Practice notes in Hevy or Strong:** when workout sync ships (it's "soon" on `app/(app)/apps/page.tsx`), add a short note to delivered routines, e.g. "Programmed by <coach> with Practice".
- **Founding-member pricing:** once Practice bills coaches, lock a lower price per client for early coaches.
- **Coach directory:** an opt-in public list of coaches, useful for search traffic once there are enough profiles.
