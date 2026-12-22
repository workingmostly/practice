# Practice app

The coach-facing web app at https://app.ourpractice.co. Next.js 16 (App Router, TypeScript),
shadcn/ui restyled with `@practice/brand`, and Supabase for the database and sign-in.

## Run it

```bash
cp apps/app/.env.example apps/app/.env.local   # then fill in the Supabase values
npm install
npm run dev                                     # http://localhost:3000
```

Read `AGENTS.md` first: this Next.js version differs from older docs.

## Checks

```bash
npm run typecheck
npm run lint
npm test          # includes the database tests, run in PGlite (no Supabase needed)
```

## Database

Migrations live in `supabase/migrations` at the repo root. After changing the schema, run
`npm run db:types -w @practice/app` to regenerate `src/lib/supabase/types.ts`.

## Google Calendar

Two-way sync with a coach's main Google Calendar: `src/lib/google-calendar.ts` explains how it works.
To set it up:

1. In Google Cloud, enable the Google Calendar API and create an OAuth client (Web application) with the
   redirect URI `<NEXT_PUBLIC_SITE_URL>/api/google/callback`.
2. On the consent screen, add the scope `https://www.googleapis.com/auth/calendar.events`. While the app is in
   "Testing", only listed test users can connect, and Google ends their access after 7 days.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SUPABASE_SECRET_KEY` and `CRON_SECRET`.

Google tells `/api/webhooks/google` when a calendar changes. It can't reach localhost, so there changes from
Google arrive when you open the calendar (at most every five minutes) or call `/api/cron/google`.

## Deploys

Vercel project `practice-app`, root directory `apps/app`. Pushes to `main` deploy to production;
other branches get preview URLs. Builds are skipped when nothing under `apps/app` or its
workspace dependencies changed.
