# Practice

Software for coaches and personal trainers who run their own business.

This repo holds everything for Practice:

| Folder | What it is |
|---|---|
| `apps/site` | The marketing site at the root of the domain. Plain HTML, CSS and JavaScript, no build step. |
| `apps/app` | The product (not started yet). |
| `docs` | Notes on decisions and the MVP. |

## The site

To view it locally:

```bash
python3 -m http.server 8000 --directory apps/site
```

Then open http://localhost:8000.

Settings (price per client, how many clients are free, the "get in touch" threshold, where sign-ups go, the Intercom workspace ID) are in the `CONFIG` block at the top of `apps/site/app.js`. App icons are in `apps/site/icons/`, taken from each app's App Store listing.

On Vercel, `vercel.json` serves `apps/site` at the root of the domain. When the app is added, give it its own Vercel project with `apps/app` as the root directory.

## Local feedback tool

When the site is opened on localhost it loads Agentation, a toolbar for leaving visual feedback, from `apps/site/dev/`. That folder and `dev/` at the root (its feedback server) are git-ignored, so neither is part of the live site.
