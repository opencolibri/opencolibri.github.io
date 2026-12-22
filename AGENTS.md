# Agent guidelines — organization website

Always re-read files before modifying them: they may have been edited by hand between sessions.

The site is built with **Astro** from `src/` (see `README.md`). Its base styles are shared with the Colibri Starter website
(`opencolibri/starter`): keep `src/styles/global.css` in line with it, except the "Colibri Starter look" block at the
end of the starter's stylesheet, which sets that site apart (violet accent, dot grid behind the hero screenshot,
monospace labels).

Every page must meet WCAG 2.1 AA in both color schemes: run `npm run build && npm run a11y` before a pull request that
changes the copy, the markup or the styles, and fix every violation it reports.

Write no AI attribution lines in a commit message or a PR body.
