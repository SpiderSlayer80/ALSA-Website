# ALSA Website

The Auckland Lankan Students Association website. Built with React + Vite, deployed on Vercel, with payments via Stripe and member data + event email blasts via Google Apps Script.

This README is the handover document for future committee members. **You don't need to be a programmer to update this site.** Most updates are just editing one file (`src/data/site.js`) and pushing the change to GitHub. Auto-deploys to the live site within ~60 seconds.

---

## Table of contents

1. [Quick reference: I want to…](#quick-reference)
2. [How the site works (the big picture)](#how-the-site-works)
3. [First-time setup on your computer](#first-time-setup)
4. [Editing site content (the most common task)](#editing-site-content)
5. [Adding images: posters, photos, sponsors, gallery covers](#adding-images)
6. [Member event email notifications](#email-notifications)
7. [Stripe payments](#stripe-payments)
8. [Deploying changes (push to GitHub)](#deploying-changes)
9. [Project structure reference](#project-structure)
10. [What every component does](#component-reference)
11. [NPM scripts reference](#npm-scripts)
12. [Troubleshooting](#troubleshooting)

---

## Quick reference

> "I want to…"

| Task | Where to look |
|---|---|
| Add or change an event | [Edit `src/data/site.js` → `EVENTS`](#editing-events) |
| Hide an event | Add `hidden: true` to the event in `EVENTS` |
| Add or remove a committee member | [Edit `src/data/site.js` → `TEAM`](#editing-team) |
| Update team photos | Drop the new photo into `src/exec photos/` |
| Add an event poster | Drop the image into `src/event posters/` and reference the filename in `EVENTS` |
| Add a sponsor | [Edit `src/data/site.js` → `SPONSORS`](#editing-sponsors), drop logo into `src/sponsors/` |
| Add a gallery album | [Edit `src/data/site.js` → `GALLERY_EVENTS`](#editing-gallery) |
| Update FAQ, hero words and photos | Edit the matching section in `src/data/site.js` |
| Email opted-in members about a new event | [Member email notifications](#email-notifications) |
| Change the membership price | `api/create-payment-intent.js` (`amount`) and the price text in `MEMBERSHIP_TIERS` |
| Update the Stripe key | See [Stripe payments](#stripe-payments) |

---

## How the site works

Three moving pieces:

1. **The website itself** — a React app that lives in `src/`. The content (events, team, sponsors, etc.) lives in **one file**: `src/data/site.js`. Edit that file, push to GitHub, and the site updates automatically (~60 seconds).

2. **Stripe payments** — when someone pays the $10 Full Membership fee, the site calls a tiny serverless function (`api/create-payment-intent.js`) that talks to Stripe. Stripe handles the actual card processing. Your Stripe dashboard is where the money lands.

3. **Google Apps Script (`apps-script.gs`)** — a Google-owned script attached to your Members Google Sheet. It does two jobs:
   - Receives signups from the join form and writes them to the sheet.
   - Sends event announcement emails to members who opted in. You trigger it from your laptop with `npm run notify`.

```
                  ┌─ Visitor ──────────────────────────────────┐
                  │  ↕   browses pages, fills out join form    │
                  ↓                                            ↑
              [ Vercel: live site ]                            │
                  │                ↓                           │
                  │           (POST signup)                    │
                  ↓                ↓                           │
            [ Stripe API ]   [ Google Apps Script ]            │
            (card payment)   ↓                                 │
                             [ Members Google Sheet ]          │
                                                               │
                             ↑                                 │
                  npm run notify (from your laptop)            │
                  triggers event email blast → opted-in members
```

The site is a **static React app** — there is no traditional backend server. All the dynamic stuff happens via:
- Vercel serverless functions (just the Stripe one)
- Google Apps Script (membership signups + event emails)

---

## First-time setup

You'll need to do this once on a new computer. ~10 minutes.

### 1. Install Node.js

1. Go to [https://nodejs.org](https://nodejs.org).
2. Download the **LTS** version (the green button on the left).
3. Run the installer. Click "Next" through everything; defaults are fine.
4. Restart your computer so the install takes effect everywhere.

To verify it worked: open a terminal (on Windows, search "PowerShell" or "Command Prompt"; on Mac, "Terminal") and type:

```
node --version
```

You should see something like `v20.11.0`. If you see an error, the install didn't complete — try restarting again.

### 2. Install Git (if you don't have it)

- **Windows**: [https://git-scm.com/download/win](https://git-scm.com/download/win) — defaults are fine through the installer.
- **Mac**: open Terminal and type `git --version` — Mac will offer to install it.

### 3. Clone the repository

In a terminal, navigate to where you want the project to live (e.g. `Documents`) and run:

```
git clone https://github.com/SpiderSlayer80/ALSA-Website.git
cd ALSA-Website
```

### 4. Install the project's dependencies

```
npm install
```

This downloads ~300 MB of libraries into a `node_modules` folder. Takes 1–2 minutes. You won't need to do this again unless `package.json` changes.

### 5. Set up local environment secrets

The site uses a Stripe **secret key** for the payment serverless function. Locally, this lives in a file called `.env.local` at the root of the repo. **This file is gitignored** — never commit it.

Create `.env.local` in the project root with:

```
STRIPE_SECRET_KEY=sk_test_REPLACE_WITH_YOUR_KEY
```

Get the key from [Stripe Dashboard → Developers → API Keys](https://dashboard.stripe.com/apikeys). For local development use the **test mode** key (starts with `sk_test_`).

### 6. Start the dev server

```
npm run dev
```

To open the dev site on your phone, use `npm run dev:phone` instead, on a network you trust.

Open [http://localhost:5173](http://localhost:5173) in your browser. Any change you save to a file will hot-reload in the browser instantly. Use `Ctrl+C` in the terminal to stop the server.

---

## Editing site content

**95% of updates happen in one file: `src/data/site.js`.** Open it in any text editor (VS Code, Notepad, Sublime — anything works).

The file is split into clearly-labelled sections with comments at the top of each. Find the section you want to update, make the change, save the file, then [push to GitHub](#deploying-changes).

### Editing events

Find the `EVENTS` array in `site.js`. Each event is an object with fields like:

```javascript
{
  id: 'meet-greet-2026',                      // unique, never reuse
  dateISO: '2026-03-19',                      // YYYY-MM-DD format — the site uses this to sort upcoming/past
  date: '19 MAR',                             // shown on the card
  time: '6:00 PM',
  title: 'Meet and Greet',
  location: 'Albert Park, Mt Eden',
  tag: 'Social',                              // small label on the card (Social / Flagship / Collab)
  description: 'A casual evening to meet…',
  color: 'blue',                              // 'blue' or 'gold' theme accent
  poster: 'Meet & Greet Event poster 2026.jpg', // filename in src/event posters/
  eventbriteUrl: '',                          // paste full Eventbrite URL when ticketed, leave '' if free
  notifyMembers: false,                       // set true and run `npm run notify` to email members
  // optional:
  tickets: [
    { name: 'ALSA Member', price: 10 },
    { name: 'Non-member', price: 15 },
  ],
  hidden: true,                               // hide event from the site entirely
}
```

**To add an event**: copy an existing event object, paste it as a new entry, change all the fields, give it a unique `id`.

**To hide an event**: add `hidden: true` to the object.

**To delete an event**: remove the object entirely (keep the surrounding `[ ]` brackets and commas correct).

The site automatically separates upcoming and past events using `dateISO`. Upcoming events show soonest first; past ones drop off the list, so add them to the gallery.

> ⚠️ **Important about the `id` field**: once you've used `npm run notify` to email members about an event, **never change that event's `id`**. The notification system uses it to remember which events have already been emailed. If you change it, members might get the same email twice.

### Editing team

Find the `TEAM` array. Each member is one line:

```javascript
{ name: 'Binuk', role: 'President', group: 'Executive Committee', photo: 'Binuk.jpg', face: { x: 51, y: 52, size: 21 } },
```

- `group` controls which row they appear in. It must be exactly one of `'Executive Committee'`, `'Managers'`, `'Committee'` or `'Junior Reps'`. A member with any other group does not show on the site, and there is no error message.
- `photo` is the filename of their photo in `src/exec photos/`.
- `face` tells the site where their face is, so it can cut a round portrait around it. The notes above `TEAM` in `site.js` explain the three numbers.

**To add a member**: drop their photo (square, JPG/PNG) into `src/exec photos/`, then add a new line in `TEAM`. Their intro picture is optional: a PNG with the same name in `src/Exec Intros/` (`Binuk.jpg` → `Binuk.png`).

**To remove a member**: delete their line in `TEAM` *and* both of their files (`src/exec photos/` and `src/Exec Intros/`). Every file in those folders is published with the site, even when no line uses it. `npm test` tells you if one is left over.

### Editing sponsors

Find the `SPONSORS` array. Drop the sponsor's logo (white background or transparent works best) into `src/sponsors/`, then add:

```javascript
{ name: 'New Sponsor Co.', photo: 'NewSponsor.jpg' },
```

### Editing gallery

Find the `GALLERY_EVENTS` array. The first entry is the featured (large) tile.

```javascript
{
  title: 'Avurudu 2026',
  date: 'APR 24TH 2026',
  year: 2026,
  photo: 'src/Covers/Avurudu 2026.jpg',  // path from project root
  albumUrl: 'https://drive.google.com/drive/folders/...',
}
```

- Drop the cover photo into `src/Covers/`.
- The `albumUrl` is the public Google Drive folder (or Facebook album) that opens when someone clicks the tile. Make sure the folder is set to "Anyone with the link → Viewer".

### Editing FAQ, the hero, sponsors, etc.

Each is a clearly-labelled array in `site.js`. Edit, add, or remove entries the same way. The structure of each entry is shown in the existing examples.

### Editing site-wide info (email, Instagram, year, etc.)

Top of `site.js`, the `SITE` object:

```javascript
export const SITE = {
  name: 'ALSA',
  fullName: 'Auckland Lankan Students Association',
  email: 'uoa.alsa2020@gmail.com',
  instagram: 'https://instagram.com/uoa.alsa',
  // …
  committeeYear: '2026',  // change this when the committee in TEAM changes
  stripeKey: 'pk_test_…',  // Stripe publishable key (safe to commit, not the secret)
  sheetsUrl: 'https://script.google.com/macros/s/…/exec',  // Apps Script web app URL
};
```

---

## Adding images

Vite (the build tool) automatically picks up images from these folders. **You don't need to "register" images anywhere** — just drop the file in the right folder and reference its filename in `site.js`.

| What | Where | Notes |
|---|---|---|
| Event posters | `src/event posters/` | Square Instagram-post style works best. JPG or PNG. Reference by filename in `EVENTS[*].poster`. |
| Team / committee photos | `src/exec photos/` | Square crop, head-and-shoulders. Reference by filename in `TEAM[*].photo`. |
| Sponsor logos | `src/sponsors/` | Transparent or white background, square or wide. Reference in `SPONSORS[*].photo`. |
| Gallery covers | `src/Covers/` | Reference by full path `src/Covers/filename.jpg` in `GALLERY_EVENTS[*].photo`. |
| Past exec photos | `src/past execs/` | Used by `HallOfFame` component. |

Filenames can have spaces, capital letters, etc. — Vite handles them. Images are auto-compressed at build time (`vite-plugin-image-optimizer`), so don't worry about file sizes too much.

---

## Email notifications

Members who tick the **"Email me about upcoming ALSA events"** checkbox on the join form get added to the email list (a `promoOptIn` column on the Members Google Sheet, set to `Pending` until they press the confirm button in their welcome email, then `Yes`). Only `Yes` rows get event emails. When you publish a new event, you can email all of them in one command.

### One-time setup

If this is the first time anyone is using the email system, follow these steps. **You only need to do this once for the lifetime of the project.**

1. Open [script.google.com](https://script.google.com) and find the Apps Script project bound to the **Members Google Sheet** (the one the join form posts to). It's the same script that's been receiving signups.

2. Open `apps-script.gs` from this repo and **replace all the code** in `Code.gs` with it. The file already routes sign-ups, contact-form messages and the event blast (which needs the `NOTIFY_TOKEN` script property, see the header of the file). Do not paste a shortened `doPost` over it.

3. In the same project: **Project Settings** → set the time zone to `Pacific/Auckland`, and add a **Script Property** `NOTIFY_TOKEN` with a long random value. Put the same value in `.env.local` as `NOTIFY_TOKEN=...` so `npm run notify` can authenticate.

   Then add a second Script Property, `STRIPE_SECRET_KEY`. Use a Stripe **restricted key** that can only *read* PaymentIntents and Charges (Stripe Dashboard → Developers → API keys → Create restricted key → PaymentIntents: Read, Charges: Read). This lets the script ask Stripe itself whether a Full membership was really paid before it writes "Paid" in the sheet. It is a different key from the one in Vercel. If the property is missing, Full sign-ups are still saved but marked `Unverified`, and the committee is emailed to check them by hand.

4. Open the **Members Google Sheet** (the one the join form populates). The sheet needs the headers the script writes (`Timestamp`, `First Name`, ... `Promo Opt-In`, `Payment Status`, `Stripe PI`, `Graduation Year`, `Membership Year`, `Submission ID`, `Welcome Email`; the full list is at the top of `apps-script.gs`). The script adds the last four headers itself if they are missing. `Welcome Email` shows `Sent`, `Waiting` or `Failed`. Header case and spacing do not matter for the opt-in lookup.

5. Back in the Apps Script editor, run the function `setupOnce` once. Click `Run` at the top of the editor. Google will pop up a permissions prompt. Approve it. This grants the script permission to send email and create triggers, remembers which Google Sheet to use, and schedules two jobs: `reconcilePayments` (once a day) and `hourlyChores` (every hour). **Run it again every time you paste in a new copy of the script**, then deploy a new version (Deploy → Manage deployments → edit → New version).

   The daily check compares Stripe with the sheet:

   - A payment with no member row gets one marked `Paid (recovered)`.
   - Refunds and disputes are marked on their rows. A partial refund shows `Part refunded`.
   - Possible double payments are reported to the committee.
   - Payment ids it has already dealt with are listed on a `Payments seen` sheet (ids only), so a member row you delete by hand is not added back.

   The hourly job sends welcome emails that had to wait, and carries on unfinished event blasts between 9am and 8pm.

6. Click `Deploy` → `Manage deployments` → pencil icon next to your existing deployment → `Version: New version` → `Deploy`. The webhook URL stays the same.

That's it. The system is now wired up.

**Check the deployed copy matches this repo.** After every redeploy (and any time you are unsure), run `npm run verify-script`. It reads the version the live script prints and compares it with `SCRIPT_VERSION` in `apps-script.gs`. If they differ, paste the file in again and deploy a new version. You can also just open the web-app URL in a browser: it prints `ALSA Apps Script is running. Version ...`.

### After pasting in a new copy of the script

1. Save the file in the Apps Script editor.
2. Run `setupOnce`. If it stops with a message about a column, move your own columns further right in the members sheet and run it again before you deploy.
3. Deploy a **new version** of the same deployment (Deploy → Manage deployments → pencil → Version: New version → Deploy).
4. In the project folder, run `npm run verify-script`.
5. In the Apps Script editor, run `checkPaidRows` once. It emails a list of `Paid` rows that Stripe does not recognise. Check those by hand.
6. Send one test contact message and one test Social sign-up from the website, and look for both in the sheet.

### How to send an event email blast

Whenever you want to email opted-in members about an upcoming event:

1. Open `src/data/site.js` in your editor.
2. Find the event in the `EVENTS` array.
3. Make sure it has a unique `id` field (e.g. `'avurudu-2026'`). **Never reuse an id from a past event.**
4. Set `notifyMembers: true` on that event.
5. Save the file.
6. Open a terminal in the project folder and run:

   ```
   npm run notify
   ```

7. The script prints out what happened — either `sent to N member(s)` (success), `partial: sent X now, Y queued ...` (over the daily quota, the rest are sent later), or `already sent — skipped` (the event was already emailed before).

8. Push the change to GitHub when you're done so the change is reflected in source control.

### What if there are more members than the daily limit?

Free Gmail caps emails at **100 per day** when sent from a script. If you have more than ~95 opted-in members, the script:

- sends the first 95 immediately,
- queues the rest on the Members Sheet,
- sends the remainder later, using the hourly job, between 9am and 8pm.

You don't need to do anything — it just happens. You can watch the progress on the `Notifications` sheet (Apps Script auto-creates this tab; columns are eventId, title, total, sent, status, etc.).

Safety built into a blast:

- **Only one blast runs at a time.** A second `npm run notify` while one is running is refused ("Another send is already running").
- **Progress is saved every 5 emails.** If a run crashes or hits Google's 6-minute limit, the hourly job (or running `npm run notify` again) carries on from the last saved point. If a run is cut off suddenly, up to a few people could get the email a second time.
- **Failed addresses are reported.** `npm run notify` prints any address Google could not send to, and they are stored in the `failedJson` column of the `Notifications` sheet. They are not retried automatically (a bounced address will keep bouncing); fix or remove them in the Members sheet.

### Editing the email template

The email itself is rendered by the function `renderEventEmailHtml` in `apps-script.gs`. To change the wording, colours, or layout, edit that function in your Apps Script project (and update the file in this repo to keep it in sync).

### Removing someone from the email list

Every event email and welcome email has an unsubscribe link, which lists the address on the `Unsubscribed` sheet. To remove someone by hand, change their `Promo Opt-In` cell to `No` on every row with their email.

### Why isn't [member] receiving emails?

Check, in order:
1. Their `promoOptIn` cell on the Members Sheet — is it `Yes`?
2. Their email column — is the address correct and includes `@`?
3. The `Notifications` tab — what does the `status` column say for that event id?
4. Their spam folder — script-sent emails sometimes land there. Tell them to mark "Not spam".

---

## Stripe payments

The Full Membership ($10) is processed by Stripe. The flow:

1. User fills out the join form, gets to the payment step.
2. Browser calls `/api/create-payment-intent` (a Vercel serverless function).
3. That function calls Stripe with the secret key and creates a "payment intent".
4. Stripe returns a `clientSecret` to the browser.
5. The browser uses Stripe.js to confirm the card payment.
6. Money lands in your Stripe account (instantly visible on the dashboard).

### Two keys, two places

| Key | Lives in | Safe to commit? |
|---|---|---|
| Publishable key (`pk_test_…` or `pk_live_…`) | `SITE.stripeKey` in `src/data/site.js` | ✅ Yes — public by design |
| Secret key (`sk_test_…` or `sk_live_…`) | Vercel environment variable `STRIPE_SECRET_KEY`; locally in `.env.local` | ❌ Never |

### Switching from test mode to live mode

Stripe gives you separate test and live keys. **Test mode keys** start with `pk_test_` / `sk_test_` — useful while developing because card `4242 4242 4242 4242` is treated as valid but not actually charged.

When you're ready for real payments:

1. In Stripe Dashboard, switch from **Test mode** to **Live mode** (top-right toggle).
2. Copy your **live publishable key** (`pk_live_…`) into `SITE.stripeKey` in `src/data/site.js`.
3. Copy your **live secret key** (`sk_live_…`) into Vercel: Project Settings → Environment Variables → edit `STRIPE_SECRET_KEY`. Redeploy.
4. Update your `.env.local` to use the live key only if you're testing real payments locally (otherwise keep test key for local dev).

### Changing the price

Four places, which must all match (`npm test` checks them):

1. `api/create-payment-intent.js`: `MEMBERSHIP_AMOUNT_CENTS = 1000` (near the top) is in **cents** (NZD $10.00). Change to e.g. `1500` for $15.
2. `fullPrice` in `SITE` at the top of `src/data/site.js` (in dollars). Every price on the page comes from it.
3. `MEMBERSHIP_AMOUNT_CENTS` at the top of `apps-script.gs`. The script re-checks the amount with Stripe and refuses a sign-up whose payment is for a different amount. The welcome email also names the price: search the file for `NZD $`. Then deploy a new version of the script.
4. The two descriptions at the top of `index.html` (search results and link previews).

### How long a membership lasts

Full membership runs from the day it is paid until 31 December of that year, whatever month that is. The site works out the date itself (`membershipEnds` in `src/utils/dates.js`), and the script writes the year of the payment in the `Membership Year` column. Members get an ALSA membership sticker (there is no card).

### How a payment is checked

The browser pays Stripe, then tells the Google Sheet script "I paid" with the payment's id. The browser cannot be believed, so the script asks Stripe directly (with the read-only key above) before it marks anyone Paid. It must be a succeeded payment, of the right amount, in NZD, made for the same email, and not already used by another sign-up. Anything else is refused.


**Going live:** change `STRIPE_SECRET_KEY` in *both* places (Vercel, and the Apps Script property) at the same time. If one is a test key and the other a live key, Stripe says "no such payment" and every Full sign-up is refused. The committee is emailed each time this happens (up to 10 an hour), so you will notice quickly.
### Protecting the payment API

`/api/create-payment-intent` only answers requests from this site's own pages and slows anyone who hammers it (40 tries per address and 8 per email in 10 minutes, per server instance only). For real protection, add a rate limit in Vercel, which takes about two minutes and needs no code:

1. Vercel dashboard → your project → **Firewall** → **Configure** → **Add rule**.
2. Name it "Limit payment API". Condition: **Request Path** *equals* `/api/create-payment-intent`.
3. Action: **Rate Limit**, 30 requests per 1 minute, keyed by **IP address** (students on campus Wi-Fi share one address, so do not set this very low). Save and publish.
4. The Google Apps Script is hosted by Google, so Vercel cannot limit it. That is why the script has its own limits. Social sign-ups get at most one welcome email per address per 10 minutes and 40 an hour in total. Paid members are not limited. A welcome email over the hourly limit is sent later, not dropped. Contact messages are limited to 20 an hour.
5. In Stripe, keep **Radar** on (it is on by default) and turn on its card-testing protection in Radar → Rules, so stolen-card testing through the form is blocked.

---

## Deploying changes

The site auto-deploys from GitHub. Push your changes to `main` and Vercel will rebuild and deploy in ~60 seconds. **There is no manual deploy step.**

### Pushing changes (the standard flow)

From a terminal in the project folder:

```bash
# See what you've changed
git status

# Stage your changes (replace with the actual files you edited)
git add src/data/site.js

# Commit with a short message describing what you did
git commit -m "added avurudu 2026 event"

# Push to GitHub
git push
```

GitHub triggers Vercel, Vercel rebuilds, the live site updates. You can watch the build progress on [vercel.com](https://vercel.com) → your project → Deployments.

### If the build fails

- Open Vercel → Deployments → click the failed build → check the logs.
- Common cause: a syntax error in `site.js` (missing comma, unmatched quote). Open the file in VS Code — it'll highlight the broken line in red.
- Fix it locally, commit, push again. The previous (working) deploy stays live until the new one succeeds.

### Rolling back

On Vercel → Deployments → find a previous successful deploy → `…` menu → Promote to Production. Done. (Use this if you push something broken and need to revert in seconds while you debug.)

---

## Project structure

```
ALSA-Website/
├── api/
│   └── create-payment-intent.js   ← Vercel serverless function for Stripe
├── scripts/
│   ├── notify.js                  ← CLI for sending event emails
│   └── verify-script.js           ← Checks the live Apps Script matches this repo
├── src/
│   ├── App.jsx                    ← Top-level layout: stitches all sections together
│   ├── main.jsx                   ← React entry point
│   ├── components/                ← All UI components (one per section)
│   │   └── join/                  ← The three steps of the Join form
│   ├── context/                   ← React contexts (e.g. ToastContext)
│   ├── data/
│   │   ├── site.js                ← ⭐ ALL editable content lives here
│   │   └── uoaProgrammes.js       ← University of Auckland programmes for the Join form
│   ├── hooks/                     ← Custom React hooks (overlay focus, scroll reveal, Stripe card)
│   ├── utils/                     ← Plain logic: Join form rules, payment, sending, events, dates, programme search
│   ├── styles/
│   │   └── site.css               ← All site styles in one file
│   ├── event posters/             ← Drop event poster images here
│   ├── exec photos/               ← Committee photos
│   ├── Exec Intros/               ← Committee intro pictures (PNG, same name as the photo)
│   ├── Covers/                    ← Gallery cover images
│   ├── sponsors/                  ← Sponsor logos
│   ├── past execs/                ← Hall of Fame photos
│   ├── Photos/                    ← Misc decorative photos
│   ├── Logos/                     ← ALSA logos
│   └── svg icons/                 ← SVG icon assets
├── apps-script.gs                 ← Google Apps Script source (paste into script.google.com)
├── tests/                         ← Automated tests (run with `npm test`)
├── eslint.config.js               ← Lint rules (run with `npm run lint`)
├── index.html                     ← HTML shell, includes Stripe.js script tag
├── package.json                   ← Project dependencies and npm scripts
├── vercel.json                    ← Vercel deployment config
├── vite.config.js                 ← Vite build config + dev API mock
└── README.md                      ← This file
```

---

## Component reference

Each component lives in `src/components/`. Most are stitched together by `App.jsx` to form the page sections.

| Component | What it does |
|---|---|
| `Hero.jsx` | The landing section: a pinned scroll story. Photo columns drift behind a card whose big three-line titles change as you scroll (`HERO_CHAPTERS` / `HERO_WALL` in `site.js`). Phones get a title-first layout with the photos below. |
| `About.jsx` | "About ALSA" section with the four pillars (Culture, Someone who has been there, Study, Sport and nights out). |
| `Events.jsx` | Upcoming event cards, or the "next one is being planned" card when nothing is scheduled. |
| `Gallery.jsx` | Photo albums grid, newest first, with a browse-by-year filter. Each card links to the event's album. |
| `Team.jsx` | Committee photos (round portraits cut around each face) grouped by role. Tap a photo for the person's intro. |
| `HallOfFame.jsx` | Past committees, used at the bottom of the Team section. `utils/pastCommittees.js` reads the names and roles from the file names. |
| `Sponsors.jsx` | Sponsor logos. |
| `FAQ.jsx` | Accordion of frequently-asked questions. |
| `Contact.jsx` | Contact form + email/Instagram links. Posts to the Apps Script (`formType: 'contact'`). |
| `Join.jsx` | The 3-step membership form: holds the answers and submits them to the Apps Script. The steps are `join/MembershipStep.jsx`, `join/DetailsStep.jsx` and `join/PaymentStep.jsx` (in a shared frame, `join/StepForm.jsx`). Its rules are in `utils/joinForm.js`. |
| `ProgrammePicker.jsx` | Searchable list of University of Auckland programmes (used by Join). Data in `data/uoaProgrammes.js`, search in `utils/programmeSearch.js`. |
| `Footer.jsx` | Site footer: links, socials, copyright. |
| `Nav.jsx` / `MobileMenu.jsx` | Top navigation bar and the phone menu. |
| `ScrollProgress.jsx` | The thin coloured progress rail showing how far down the page you are. |
| `ScrollToTop.jsx` / `StickyJoin.jsx` | The floating "back to top" button and the phone "Join ALSA" pill. |
| `Modal.jsx` | The "you're in" dialog shown after joining. |
| `LazyImg.jsx` | An image that only loads when it is near the screen. |
| `SectionHead.jsx` | A section's title and the line under it. |
| `icons.jsx` | The custom line-icon set. |

---

## NPM scripts

Run these from the project folder in a terminal.

| Script | What it does |
|---|---|
| `npm install` | Downloads all dependencies into `node_modules/`. Run once after cloning, and again if `package.json` changes. |
| `npm run dev` | Starts the local dev server at [localhost:5173](http://localhost:5173). Hot-reloads on save. Also serves the `/api/*` serverless functions locally so Stripe payments work in dev. |
| `npm run build` | Builds the production bundle into `dist/`. Vercel runs this automatically on every push — you rarely need to run it yourself. |
| `npm run preview` | Serves the production build locally (after `npm run build`). Useful for sanity-checking what Vercel will deploy. |
| `npm test` | Runs the automated tests (form rules, programme search, site data, the payment API, and the Apps Script run in a sandbox). |
| `npm run lint` | Checks the code for unused variables, broken React hooks and other mistakes. |
| `npm run check` | Lint, tests and a production build in one go. Run this before you push. |
| `npm run verify-script` | Checks the Apps Script that is live is the same version as `apps-script.gs` in this repo. |
| `npm run notify` | Reads `EVENTS` in `site.js`, finds entries with `notifyMembers: true`, and POSTs each to the Apps Script to email opted-in members. Idempotent — safe to re-run. |

---

## Apps Script reference

`apps-script.gs` is the Google Apps Script source code. It's **not** part of the Vite build — it's a standalone Google service that lives at [script.google.com](https://script.google.com). The file in this repo is the "source of truth" for what's been pasted into Google.

### Key functions in `apps-script.gs`

| Function | What it does |
|---|---|
| `handleNotify(event)` | Entry point for email blasts. Called from your `doPost` when `body.action === 'notify'`. Filters opted-in members, sends a batch up to the Gmail quota, queues the rest. Dedupes by `event.id`. |
| `resumeNotifications()` | Sends the people still queued from an unfinished blast. |
| `hourlyChores()` | Runs every hour. Sends welcome emails that had to wait, and carries on unfinished blasts between 9am and 8pm. |
| `checkPaidRows()` | Run once by hand after upgrading. Emails a list of `Paid` rows that Stripe does not recognise. |
| `getOptedInMembers()` | Reads the Members sheet, finds rows where `Promo Opt-In` is `Yes`/`true`, leaves out unsubscribed addresses, returns a deduplicated list of `{email, firstName}`. |
| `sendEventEmail(recipient, event)` | Sends one branded HTML+plaintext email via `MailApp.sendEmail`. |
| `renderEventEmailHtml(recipient, event)` | Builds the HTML email body — edit this to change colours, layout, copy. |
| `handleSignup(body)` | Saves a sign-up. For Full members it first calls `verifyStripePayment`, so "Paid" always means Stripe confirmed it. |
| `verifyStripePayment(piId, email)` | Asks Stripe about one payment. Returns verified, rejected, or unavailable (Stripe could not be asked). |
| `setupOnce()` | Grants Mail/Trigger permissions, stores the sheet's id, and schedules `reconcilePayments()` (daily) and `hourlyChores()` (hourly). Run from the Apps Script editor after installing or updating. |
| `getOrCreateNotificationsSheet()` | Auto-creates the `Notifications` tab on first run, used as a dedupe + queue log. |

### Configuration constants

At the top of `apps-script.gs`:

```javascript
var MEMBERS_SHEET_NAME    = 'Form responses 1';   // ← change if your members tab is named differently
var FROM_NAME             = 'ALSA Auckland';
var REPLY_TO              = 'uoa.alsa2020@gmail.com';
var SITE_URL              = 'https://alsa-website-chi.vercel.app';   // used for links and the logo in emails
var QUOTA_HEADROOM        = 5;                    // safety buffer below Gmail's 100/day cap
var NEXT_DAY_HOUR_NZ      = 9;                    // earliest hour (NZ) for sending queued blast emails
var SCRIPT_VERSION        = '2026-12-23.2';       // bump on every change; `npm run verify-script` compares it with the live copy
var MEMBERSHIP_AMOUNT_CENTS = 1000;               // must match api/create-payment-intent.js
var CONFIRMATION_EMAILS_PER_HOUR = 40;            // Social welcome emails over this are sent later; paid members are not limited
var CONTACT_MESSAGES_PER_HOUR    = 20;
```

After editing, you must **redeploy** the Apps Script for changes to take effect: `Deploy` → `Manage deployments` → pencil → `New version` → `Deploy`.

---

## Troubleshooting

### `npm run dev` fails with "command not found"

Node.js isn't installed or isn't on your PATH. Reinstall from [nodejs.org](https://nodejs.org), restart your computer, try again.

### The dev server starts but Stripe payments fail

Probably missing the `.env.local` file or the secret key inside it. See [first-time setup → step 5](#first-time-setup).

### `npm run notify` says `SITE.sheetsUrl is empty`

The `sheetsUrl` field in `src/data/site.js` is missing or blank. It should be your Apps Script web app URL, ending in `/exec`. You can find it in Apps Script → `Deploy` → `Manage deployments`.

### `npm run notify` fails with HTTP errors

- **HTTP 401 / 403**: Apps Script deployment access is set to "Only myself". Change to "Anyone" in the deployment settings.
- **HTTP 500**: There's an error inside the Apps Script. Open the script editor → `Executions` to see the stack trace.
- **Network error**: Your internet, or Google's servers being temporarily down.

### Members aren't receiving emails

Check the [email notifications troubleshooting](#email-notifications) section above.

### A page change isn't showing up on the live site

1. Did you `git push`?
2. Did the Vercel build succeed? Check vercel.com → Deployments.
3. Try a hard refresh (Ctrl+Shift+R / Cmd+Shift+R) — your browser may have cached the old version.

### I broke something — how do I undo?

If you've pushed a broken change:
- **On Vercel**: go to Deployments, find the last working build, click `…` → "Promote to Production". Live site is fixed in ~10 seconds.
- **In the code**: `git revert HEAD` will create a new commit that undoes the most recent commit. Then `git push`.

### Where do I get help?

- **Site bugs / build issues**: open an issue at the GitHub repo.
- **Stripe questions**: [stripe.com/docs](https://stripe.com/docs).
- **Apps Script questions**: [developers.google.com/apps-script](https://developers.google.com/apps-script).
- **Anything else**: ask whoever set up the site originally, or post in the committee group chat.

---

## Credits

Site built and maintained by the ALSA committee. Tech stack: React + Vite, Vercel, Stripe, Google Apps Script, Framer Motion.
