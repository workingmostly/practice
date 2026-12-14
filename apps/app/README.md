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

## Deploys

Vercel project `practice-app`, root directory `apps/app`. Pushes to `main` deploy to production;
other branches get preview URLs. Builds are skipped when nothing under `apps/app` or its
workspace dependencies changed.
