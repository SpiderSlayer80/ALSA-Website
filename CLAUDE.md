# ALSA Website

The Auckland Lankan Students Association website. React + Vite, deployed on Vercel, payments via Stripe, member data and event email blasts via Google Apps Script. See README.md for the full handover guide. Most content lives in `src/data/site.js`.

## Project notes

- **Apps Script notify route is token-protected:** `doPost`'s `action:'notify'` requires `token` matching the NOTIFY_TOKEN Script Property. `npm run notify` reads NOTIFY_TOKEN from `.env.local`. Changing `apps-script.gs` needs a manual redeploy in script.google.com (the repo copy is reference only).
- **Stripe key in `site.js` is a TEST key (`pk_test...`):** payments stay in test mode until it is swapped for `pk_live` and the live `STRIPE_SECRET_KEY` is set in Vercel env.
- **Event `hidden: true` flag** must be honoured in BOTH the upcoming and past filters in `Events.jsx`.
- **CSP lives in `vercel.json` headers.** Any new third-party script, font or API domain must be added there or it is blocked in production (but not in `vite dev`, which serves no CSP).
- **Copy voice:** warm, specific, student-run tone. Avoid generic "vibrant community" phrasing. Testimonials are attributed quotes, never rewrite them.
- **Icons:** never use emoji as UI icons. Use the custom line-icon set in `src/components/icons.jsx` (24px grid, 2px rounded strokes, currentColor). It includes a liya-vela `Ornament` flourish for section headings. Pillar icons are keyed via `PILLAR_ICONS` in `About.jsx`.
- **Gotcha:** `global.css` styles the bare `footer` element (the site footer). Any `<footer>` inside a component (e.g. blockquote footers) inherits its dark background. Override it or use a div.
- **Hero:** the user rejected the stats bar ("183 members / 10+ events / 5 universities") as AI-template filler, so `HERO_STATS` was deleted. The hero shows a ticket-stub card with the next upcoming event from `EVENTS` (falls back to an Instagram nudge when none). Do NOT reintroduce stat grids or counters.
