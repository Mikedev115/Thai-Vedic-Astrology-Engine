# The web page

<https://mikedev115.github.io/Thai-Vedic-Astrology-Engine/>, served by GitHub Pages from the branch `gh-pages`, which holds only the built files.

- The sky is the code of the program (`src/lib/space`). `suriyayat.ts` is a copy of the Go rules, held against Go by `tests/suriyayat.test.ts`.
- Work on it, in `app/frontend`: `npx vite -c vite.site.config.ts`. Type check: `npx tsc -p tsconfig.site.json`.
- Build: `npx vite build -c vite.site.config.ts` writes `app/build/bin/site`. To publish, replace the files of `gh-pages` with these, keep `.nojekyll`, and push.
- `public/shots` are smaller copies of `docs/images`. When the version with the sky in three dimensions is released, take out the sentence about version 2.0.1 in `index.html`, and let its link to the guide lead to `main` again.
