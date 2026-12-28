# ALSA Website

The Auckland Lankan Students Association website. Built with React + Vite, deployed on Vercel, with payments via Stripe and member data + event email blasts via Google Apps Script.

This README is the handover document for future committee members. **You don't need to be a programmer to update this site.** Most updates are just editing one file (`src/data/site.js`) and pushing the change to GitHub. Auto-deploys to the live site within ~60 seconds.

---

## Table of contents

1. [Quick reference: I want to…](#quick-reference)
2. [How the site works (the big picture)](#how-the-site-works)
3. [First-time setup on your computer](#first-time-setup)
4. [Editing site content (the most common task)](#editing-site-content)
5. [Adding photos and posters](#adding-images)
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
| Change what happens in which month | [`YEAR_LINE` in `src/data/site.js`](#editing-the-year) |
| Add or remove a committee member | [Edit `src/data/site.js` → `TEAM`](#editing-team) |
| Hand over to a new committee | [Editing the committee](#editing-team) |
| Add a photo | [`npm run photo`](#adding-images), then use its name in `site.js` |
| Add an event poster | Drop the image into `src/event posters/` and reference the filename in `EVENTS` |
| Add a sponsor | [Their picture, and a line in `SPONSORS`](#editing-sponsors) |
| Add a gallery album | [Edit `src/data/site.js` → `GALLERY_EVENTS`](#editing-gallery) |
| Change the words anywhere on the page | Edit the matching section in `src/data/site.js` |
| Email opted-in members about a new event | [Member email notifications](#email-notifications) |
| Change the membership price | [Four places](#changing-the-price), and they have to match |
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

Find the `EVENTS` array in `site.js`. Each event looks like this:

```javascript
{
  id: 'meet-greet-2027',                      // unique, never changed and never reused
  dateISO: '2027-03-18',                      // YYYY-MM-DD. The page works everything out from this
  date: '18 MAR',                             // these two are written in the email
  time: '6:00 PM',
  title: 'Meet and Greet',
  location: 'Albert Park',
  description: 'The first hangout of the year, before lectures get busy.',
  eventbriteUrl: '',                          // the Eventbrite link if there are tickets, '' if not
  notifyMembers: false,                       // see "Email notifications" below
  // all of these can be left out:
  photo: 'knot20',                            // a name from src/data/photos.js
  poster: 'Meet & Greet 2027.jpg',            // a file in src/event posters/
  tickets: [{ name: 'ALSA member', price: 10 }, { name: 'Door sales', note: 'cash only' }],
  hidden: true,                               // keeps the event off the site
}
```

**To add an event**, copy one that is there, paste it, change every field and give it a new `id`.

**To hide an event**, add `hidden: true`. **To remove one**, delete it from its `{` to its `},`.

The next event with a date gets the big ticket and the button at the top of the page. The day after, both move on by themselves. You never have to take an old event down.

> ⚠️ **Important about the `id` field**: once you've used `npm run notify` to email members about an event, **never change that event's `id`**. The notification system uses it to remember which events have already been emailed. If you change it, members might get the same email twice.

### Editing the year

`YEAR_LINE` holds what usually happens when: Meet and Greet in March, New Year in April and so on. These are the tickets people see before a date is set. Once an event in `EVENTS` has a date, its own ticket replaces the matching month. The two are matched by a word they share, so "Futsal Tournament 2027" takes the place of "Futsal".

### Editing team

The committee is shown with photos, everybody the same size. `TEAM` has a block for each team, and each person is one line in it:

```javascript
{
  team: 'Leadership',
  people: [
    { name: 'Binuk', role: 'President' },
  ],
},
```

Teams and people appear in the order you write them. Leave `role` out when the name of the team already says it, like for the Junior Representatives.

To add or replace somebody's photo (ask them first):

```bash
npm run portrait -- "C:/Users/me/Pictures/nimali.jpg" Nimali 51 40 20
```

The name has to be the one in `TEAM`. The three numbers say where the face is in the photo, in %: how far from the left, how far from the top, and how wide it is. They make every face come out the same size. Without them the top middle of the photo is used. Somebody without a photo gets the first letter of their name.

**When a new committee takes over:**

1. Copy the old committee into `PAST_COMMITTEES`, at the top (the newest goes first).
2. Write the new names in `TEAM`.
3. Add a photo of each of them, and delete the old ones from `src/Photos/team/`.
4. Swap the group photo in the Join section if you have a newer one: add it with `npm run photo`, then put its name in `<Photo name="all20" … />` in `src/components/Join.jsx`. Pick one with lots of people in it.

### Editing sponsors

Put their banner or logo in `src/sponsors/`, then add a line to `SPONSORS`:

```javascript
{ name: 'New Sponsor Co.', picture: 'new-sponsor.png', offers: 'what the banner says, in a few words' },
{ name: 'Another Sponsor', picture: 'another-logo.png', logo: true },
```

- `picture` is the file name, exactly as it is in the folder. Use the file as they sent it: the page cuts off an empty edge and makes it smaller by itself.
- `logo: true` is for a logo. Leave it out for a banner.
- `offers` is read out to blind visitors, because a banner is a picture of words.
- `url` is optional. With it, the picture opens their website.

### Editing gallery

Every past event is one entry in `GALLERY_EVENTS`, newest first:

```javascript
{ title: 'Avurudu and Puthandu 2027', date: '16 April 2027', photo: 'dance27', albumUrl: 'https://drive.google.com/drive/folders/...' },
```

- The page puts them under the year in `date`. The newest year is open at first, and every event of the picked year is in view.
- `photo` is the thumbnail. [Add a photo](#adding-images) first, a wide one, and use its name here. If the wrong part shows, add `y: 20` for more of the top or `y: 80` for more of the bottom (`x` does the same for left and right).
- A year with an odd number of events shows one of them big: the newest, or the one with `lead: true`.
- `albumUrl` is the Google Drive folder (or Facebook album). Set the folder to "Anyone with the link → Viewer", or visitors will hit a sign-in page. No album? Write `''` and the photo is shown without a link.

### Editing FAQ, the hero, sponsors, etc.

They are all lists in `site.js`, and the comment above each one says what its fields do. Three things to know:

- `HERO` has the greetings. Get any change to the Sinhala or Tamil checked by somebody who reads it.
- `WORRIES` is the "First time?" part: what new people worry about, and what we write back, a sentence to a line. Keep it at five, and keep them short. On a phone the picked one goes up into the chat and the other four sit underneath, two by two, so a sixth would stick out.
- In `FAQ`, an answer stays hidden until somebody opens the question. `bold` are the words that matter in it. They have to appear in the answer exactly as written.

Run `npm run check` afterwards. It catches a name that doesn't match, a missing photo or a date that doesn't exist.

### Editing site-wide info (email, Instagram, year, etc.)

Top of `site.js`, the `SITE` object:

```javascript
export const SITE = {
  name: 'ALSA',
  email: 'uoa.alsa2020@gmail.com',
  instagram: 'https://instagram.com/uoa.alsa',
  // …
  stripeKey: 'pk_test_…',  // Stripe publishable key (safe to commit, not the secret)
  sheetsUrl: 'https://script.google.com/macros/s/…/exec',  // Apps Script web app URL
};
```

---

## Adding images

**A photo.** One command saves it in the three sizes the page needs and writes its line in `src/data/photos.js`:

```bash
npm run photo -- "C:/Users/you/Pictures/IMG_1234.jpg" cricket27 "The whole team after the match"
```

The first part is the file, the second a short name you make up, and the third is what the photo shows (blind visitors have it read out to them). It also removes hidden data, such as where the photo was taken. After that, use the name in `site.js`.

iPhone photos ending in `.HEIC` need saving as a JPG first.

Our rules for photos on the page:

- Groups only. Nobody on their own and no pairs, because being the face of the website is a lot to ask of someone.
- No names on anyone, no drinks.
- If somebody asks not to be shown, take the photo off, and check the album covers too.
- Each photo appears once. The checks tell you if you use one twice.

**A poster.** Put the file in `src/event posters/` and write its name in the event's `poster`. A square JPG or PNG works best.

The pictures of the old site (covers, exec intros, past committees, logos) are no longer in the project. They are still in its git history.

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
│   ├── add-photo.js               ← `npm run photo`
│   ├── add-portrait.js            ← `npm run portrait`
│   ├── open-photo.js              ← opens a photo the right way up, for the two above
│   ├── notify.js                  ← `npm run notify`: sends event emails
│   └── verify-script.js           ← checks that the live Apps Script is this version
├── src/
│   ├── data/
│   │   ├── site.js                ← ⭐ ALL editable content lives here
│   │   ├── photos.js              ← every photo: its size and what it shows
│   │   ├── tickets.js             ← works out today's tickets from site.js
│   │   └── uoaProgrammes.js       ← the list of degrees in the join form
│   ├── App.jsx, main.jsx          ← put the sections together, in page order
│   ├── components/                ← what is on the page (React)
│   ├── behaviours/                ← how it moves (plain JavaScript, one file per section)
│   ├── styles/                    ← how it looks (one file per section, loaded by site.css)
│   ├── context/, hooks/           ← opening the two forms, starting the movement, the Stripe card
│   ├── utils/                     ← plain logic with tests: form rules, sending, dates, search
│   ├── Photos/film/               ← the photos, in three sizes
│   ├── Photos/team/               ← the committee's portraits
│   ├── sponsors/                  ← the sponsors' banners and logos
│   ├── event posters/             ← drop event posters here
│   ├── art/                       ← the lion, the group photo, the skyline
│   └── fonts/                     ← the two typefaces, with Sinhala and Tamil letters
├── public/                        ← the 404 page, the sharing picture, files for search engines
├── apps-script.gs                 ← Google Apps Script source (paste into script.google.com)
├── tests/                         ← automated tests (run with `npm test`)
├── index.html                     ← the empty page React fills, and what search engines read
├── emails.html                    ← the page behind the confirm and unsubscribe links in emails (`src/emails.js`)
├── vercel.json                    ← security headers. A new outside service has to be added here
├── DESIGN.md                      ← the look: colours, type, film, tickets, and what to avoid
└── README.md                      ← this file
```

---

## Component reference

Each component lives in `src/components/`. Most are stitched together by `App.jsx` to form the page sections.

| Component | What it does |
|---|---|
| `Nav.jsx` | The bar at the top, and the menu on phones. |
| `Hero.jsx` | The opening: strips of film with moving photos, and the greeting in English, Sinhala and Tamil. |
| `Gallery.jsx` | "Photos": pick a year and see every event of it. A photo opens its album. |
| `Events.jsx`, `NextTicket.jsx` | "Coming up": the tickets, and the small ticket button at the top of the page. |
| `FirstTime.jsx` | "First time?": what new people worry about, as messages, and what the club writes back. On phones it's a chat that fits on one screen. |
| `FAQ.jsx` | "The boring bits". |
| `Join.jsx` | "Sign up": the two ways to join, and a photo of everybody. |
| `Team.jsx` | The committee with their photos, team by team, and the earlier committees. |
| `Sponsors.jsx` | The sponsors' banners and logos. |
| `Footer.jsx` | "Say hi": the harbour, Instagram, Facebook and email. |
| `Sheets.jsx`, `Sheet.jsx` | The panel both forms open in. |
| `JoinForm.jsx`, `JoinDetails.jsx`, `JoinReview.jsx`, `ProgrammePicker.jsx`, `Field.jsx` | The join form and its steps. Its rules are in `utils/joinForm.js`, paying is in `utils/payment.js`. |
| `AskForm.jsx`, `PrivacyNote.jsx` | The message form, and the note about personal details. |
| `Photo.jsx` | One photo, in the right size for the screen. |
| `ErrorBoundary.jsx` | Keeps the rest of the page up if one section breaks. |
| `icons.jsx` | The line icons. |

Only the opening moves by itself. It stands still for anyone whose phone or computer asks for less motion, and on a slow device the film gets lighter by itself.

**Which devices.** Phones, tablets, laptops and big screens, in Safari 15, Chrome 100 or anything newer. `styles/older.css` has what the older ones need. A browser that is older still shows a few words and a link to our Instagram.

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
| `npm run photo` | Adds a photo in the three sizes the page needs. See [Adding photos and posters](#adding-images). |
| `npm run portrait -- "file" Name 51 40 20` | Adds or replaces somebody's photo in the team section. See [Editing team](#editing-team). |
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
var SCRIPT_VERSION        = '2026-12-28.1';       // bump on every change; `npm run verify-script` compares it with the live copy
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

Site built and maintained by the ALSA committee. Tech stack: React + Vite, Vercel, Stripe, Google Apps Script. The typefaces are Yaldevi and Hanken Grotesk, both free to use (`src/fonts/OFL.txt`).
