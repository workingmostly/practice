# Help centre

The articles behind ourpractice.co/help. Each one is a text file in `articles/`; `topics.mjs` says which topic it's in and in what order.

After changing anything, run `npm run help` from the top of the repository. It writes the finished pages to `apps/site/help/`, which are committed with everything else. It also checks every link and picture.

- A picture: `![What it shows](clients.webp)`, from `apps/site/help/img/`. If there's a `clients-dark.webp` beside it, that's shown in dark mode. Pages clients see are always light, so those have one picture.
- A drawing of another tool's screen: a `sketch` block. See `sketches.mjs`. These are drawn, not copied, because we don't have the right to publish other companies' screens.
- A note: a line starting with `> `. A warning: `>! `.
- When the app's wording changes, search the articles for the old label.
- Guides for other tools were checked against their own help pages in December 2026. Check them again now and then, along with `apps/app/src/lib/switching/sources.ts`.
