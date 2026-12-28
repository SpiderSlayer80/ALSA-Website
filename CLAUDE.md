# ALSA Website

The Auckland Lankan Students Association website. React + Vite, deployed on Vercel, payments via Stripe, member data and event email blasts via Google Apps Script. See README.md for the full handover guide. Most content lives in `src/data/site.js`.

## Project notes

- **Apps Script notify route is token-protected:** `doPost`'s `action:'notify'` requires `token` matching the NOTIFY_TOKEN Script Property. `npm run notify` reads NOTIFY_TOKEN from `.env.local`. Changing `apps-script.gs` needs a manual redeploy in script.google.com (the repo copy is reference only).
- **Stripe key in `site.js` is a TEST key (`pk_test...`):** payments stay in test mode until it is swapped for `pk_live` and the live `STRIPE_SECRET_KEY` is set in Vercel env.
- **Event `hidden: true` flag** must be honoured by `upcomingEvents` in `src/utils/yearLine.js` (the hero and `Events.jsx` both use it).
- **Membership:** Full is NZD $10 and runs from the day it is paid until 31 December of that year (never "a year" or "12 months"). Members get a membership **sticker**, not a card. The price is `SITE.fullPrice`; the end date is `membershipEnds()` in `src/utils/dates.js`.
- **CSP lives in `vercel.json` headers.** Any new third-party script, font or API domain must be added there or it is blocked in production (but not in `vite dev`, which serves no CSP).
- **Copy voice:** warm, specific, student-run tone. Avoid generic "vibrant community" phrasing. There are no testimonials on the site; do not invent quotes.
- **Icons:** never use emoji as UI icons. Use the custom line-icon set in `src/components/icons.jsx` (24px grid, 2px rounded strokes, currentColor).
- **Where things are:** what is on the page is in `src/components/`, how it moves in `src/behaviours/` (plain JavaScript started by `useBehaviour`, everything ends with its `signal`), how it looks in `src/styles/` (one file per section, all listed in `site.css`; `older.css` has the fallbacks for old browsers). The look and its rules: `DESIGN.md`.
- **Few words:** headings say what the section is ("Sign up", "Photos"), with no explaining line underneath. Details are one tap away.
- **Hero:** strips of film (WebGL, with a plain version when that is missing) and a greeting that takes turns in English, Sinhala and Tamil, each for the same time (`HERO` in `site.js`). The film look stays in the hero: no film, cinema or credits below it. Do NOT reintroduce stat bars or counters, or name tags on the photos.
- **Photos:** `npm run photo` adds one in three sizes (`src/Photos/film/`, `middle/`, `small/`) and its line in `src/data/photos.js`. Groups only, nobody singled out (the one exception: the committee's portraits in the team section, `npm run portrait`, `src/Photos/team/`), no drinks, no food as the subject, never the same photo twice. The photo must not show the person the user asked to exclude.
- **Page order:** Hero, Join, Coming up, Photos, First time?, FAQ, Team, Sponsors, footer. Joining is the priority, so it stays at the top.
- **Motion:** always check `motion.on` (`src/utils/motion.js`). It is off for people whose device asks for less motion; the page has to work and look finished without it. There is no pause button (the user had it removed), so nothing outside the hero may move by itself. Slow devices get a lighter film: `EFFORTS` in `src/behaviours/film.js`.
- **Any device:** 240 to 5120 px wide, big letters, phones on their side, Safari 15 and Chrome 100. Size things with `var(--vw)`, not `vw`: the page stops growing at 2560 px. `src/behaviours/hang.js` places the film strips and `tests/hang.test.js` guards it. On phones, whatever a tap changes has to be on the same screen as the thing you tap, and buttons sit in even blocks, not ragged stacks.
- **Year line:** `YEAR_LINE` in `site.js` is the yearly rhythm, shown as tickets in `Events.jsx`. A dated event replaces the matching month (`src/utils/yearLine.js`, `src/data/tickets.js`).
- **Forms open in a sheet** (`src/context/SheetContext.jsx`). An open sheet is a step in the browser's history, so Back closes it.
- **Brand and positioning:** ALSA blue and gold are the main colours; everything else is built around them. The site copy says it is based at the University of Auckland; never name or count other universities.
- **Forms read the script's reply** (`src/utils/submit.js` posts as `text/plain`, so no preflight). Never go back to `no-cors`: it reports every refusal as success.
- **Event emails are double opt-in:** `Promo Opt-In` is `Pending` until the emailed link is used. Links in emails open `emails.html` on this site, never `script.google.com`: Google breaks those for anyone signed in to two accounts.
- **Checks:** `npm run check` runs lint, the tests in `tests/` and a production build. Run it before handing work over. `apps-script.gs` is tested by loading the real file into a sandbox, so keep the sheet columns and `tests/apps-script.test.js` in step.
