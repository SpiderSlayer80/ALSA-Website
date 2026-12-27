# ALSA Website

The Auckland Lankan Students Association website. React + Vite, deployed on Vercel, payments via Stripe, member data and event email blasts via Google Apps Script. See README.md for the full handover guide. Most content lives in `src/data/site.js`.

## Project notes

- **Apps Script notify route is token-protected:** `doPost`'s `action:'notify'` requires `token` matching the NOTIFY_TOKEN Script Property. `npm run notify` reads NOTIFY_TOKEN from `.env.local`. Changing `apps-script.gs` needs a manual redeploy in script.google.com (the repo copy is reference only).
- **Stripe key in `site.js` is a TEST key (`pk_test...`):** payments stay in test mode until it is swapped for `pk_live` and the live `STRIPE_SECRET_KEY` is set in Vercel env.
- **Event `hidden: true` flag** is honoured in one place, `upcomingEvents()` in `src/utils/events.js` (used by the hero and the Events section). Use that function for any new list of events.
- **Membership:** Full is NZD $10 and runs from the day it is paid until 31 December of that year (never "a year" or "12 months"). Members get a membership **sticker**, not a card. The price is `SITE.fullPrice`; the end date is `membershipEnds()` in `src/utils/dates.js`.
- **Committee photos are public:** every file in `src/exec photos/` and `src/Exec Intros/` is published, so delete both files when somebody leaves (a test checks this).
- **CSP lives in `vercel.json` headers.** Any new third-party script, font or API domain must be added there or it is blocked in production (but not in `vite dev`, which serves no CSP).
- **Copy voice:** warm, specific, student-run tone. Avoid generic "vibrant community" phrasing. There are no testimonials on the site; do not invent quotes.
- **Icons:** never use emoji as UI icons. Use the custom line-icon set in `src/components/icons.jsx` (24px grid, 2px rounded strokes, currentColor). Pillar icons are keyed via `PILLAR_ICONS` in `About.jsx`.
- **Gotcha:** `src/styles/site.css` styles the bare `footer` element (the site footer). Any `<footer>` inside a component (e.g. blockquote footers) inherits its dark background. Override it or use a div.
- **Hero:** a pinned scroll story on desktop (one CSS variable `--p` driven by scroll; `HERO_CHAPTERS` and `HERO_WALL` in `site.js`) and a separate title-first layout on phones. Every wall photo must be a different file and must not show the person the user asked to exclude. Do NOT reintroduce stat bars or counters, or name tags on the photos.
- **Brand and positioning:** ALSA blue and gold are the main colours; everything else is built around them. The site copy says it is based at the University of Auckland; never name or count other universities.
- **Forms read the script's reply** (`src/utils/submit.js` posts as `text/plain`, so no preflight). Never go back to `no-cors`: it reports every refusal as success.
- **Event emails are double opt-in:** `Promo Opt-In` is `Pending` until the emailed link is used.
- **Checks:** `npm run check` runs lint, the tests in `tests/` and a production build. Run it before handing work over. `apps-script.gs` is tested by loading the real file into a sandbox, so keep the sheet columns and `tests/apps-script.test.js` in step.
