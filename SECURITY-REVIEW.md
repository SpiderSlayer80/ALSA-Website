# ALSA website: security and reliability review

Reviewed: 30 Nov 2026. Scope: the React site, `api/create-payment-intent.js`, `apps-script.gs` (Google Sheet, email, blasts), `vercel.json`, build tooling, dependencies and the accounts the site depends on.
Method: read every backend file, traced each browser input to where it ends up, scanned for dangerous code patterns and committed secrets, ran `npm audit`, and tested the fixes with 115 automated tests.

## What this site's real risk is

The site has no database, no logins and no server-side rendering, so the usual web attacks (SQL injection, XSS, session theft) have almost nothing to hit. React escapes everything it renders, nothing uses `innerHTML` or `eval`, and card numbers go straight to Stripe and never touch your code.

The real risk is the **public Google Apps Script URL**. It is inside the website bundle, so anyone can read it and send it anything. Everything that follows is mostly about that URL, the money, the member data, and the one Google account that owns it all.

## Update, 22 Dec 2026

A second pass fixed most of the "Still open" list in the code: event emails now need confirmation (double opt-in) and have unsubscribe links, a daily check records unsigned payments, refunds and disputes, forms show the script's real answer, payments are never started twice, blasts keep their queue on its own sheet, a privacy note sits next to both forms, and both forms have a honeypot. **None of it is live until the site is pushed and the script is redeployed (run `setupOnce` again).**

Still needs a person: 2FA and a second owner on the Google account, live Stripe keys, a Vercel Firewall rate limit, Stripe Radar card-testing rules, a real domain if wanted, and a stronger bot check (Cloudflare Turnstile) if spam appears.

## Update, 23 Dec 2026

Script version `2026-12-23.1`:

- `setupOnce` stores the sheet's id and creates two jobs: `reconcilePayments` (daily) and `hourlyChores` (hourly). The hourly job sends welcome emails that had to wait, and carries on unfinished event blasts between 9am and 8pm.
- Social sign-ups are limited to 40 welcome emails an hour. Paid members are not limited. Emails over the limit are sent later, not dropped.
- Blast progress is saved every 5 emails.
- Two new columns at the end of the member sheet, after `Membership Year`, are added automatically: `Submission ID` and `Welcome Email` (`Sent`, `Waiting` or `Failed`).
- A new `Payments seen` sheet keeps payment ids only, so a member row deleted by hand is not added back.
- Possible double payments are reported to the committee, and partial refunds show `Part refunded`.
- `checkPaidRows()` is run once by hand after upgrading. It emails a list of `Paid` rows that Stripe does not recognise.

None of this is live until the script is pasted in and a new version is deployed. The checklist is in the README.

## Fixed in this pass

| # | Weakness | How it could be abused | Fix |
|---|---|---|---|
| 1 | **Full membership trusted the browser's "I paid"** (High) | Anyone could POST a sign-up saying Paid with a made-up payment id, and get a free Full membership. | The script now asks Stripe about the payment. It must have succeeded, be NZ$10, be a membership, be for the same email, and not already be used. Fakes are refused and the committee is emailed. |
| 2 | One payment could be reused | A single real $10 payment could be submitted for many people. | One payment id, one row. |
| 3 | The browser chose the "Paid" label for any tier | A Social sign-up could claim it paid. | The server decides the Payment Status and Paid columns. |
| 4 | Payment API open to any caller (Medium) | Another website, or a script, could create unlimited payment attempts and use your form to test stolen cards. | Only the site's own pages are accepted (Origin check), and each address is slowed after 40 tries, and each email after 8, in 10 minutes. This is per server instance, so it is a speed bump; the Vercel Firewall rule in the README is the real limit. |
| 5 | Sign-up form usable as an email-bombing tool (Medium) | Submit someone else's address repeatedly and ALSA's Gmail keeps mailing them. | Social sign-ups: one welcome email per address per 10 minutes, 40 an hour overall; extra ones are sent later. Paid members are not limited. Sign-ups are still saved. |
| 6 | Contact form usable as a relay (Medium) | Anyone could push unlimited text into the committee inbox from ALSA's own account. | One message a minute per sender, 20 an hour overall. |
| 7 | Line breaks in names reaching an email subject (Low) | Header injection attempts. | Line breaks are turned into spaces. |
| 8 | Two blasts could run at once | Double-clicking `npm run notify` could email everyone twice. | Blasts take a lock; a second one is refused. |
| 9 | A crashed or timed-out blast lost its place | Next run emailed people again, or silently skipped them. | Progress is saved every 5 emails and a run stops cleanly before Google's 6-minute limit. |
| 10 | Failed recipients disappeared | Bounced addresses were only written to a log nobody reads. | They are listed by `npm run notify` and stored on the Notifications sheet. |
| 11 | Year baked into a column (`Continuing 2027`) | The data silently goes wrong in 2027. | Now `Continuing Next Year`; the old name is still accepted from pages cached before the change. |
| 12 | No way to tell if the live script matched the repo | The deployed script could be older or hand-edited without anyone knowing. | The script prints a version. `npm run verify-script` compares it. **Right now it reports the live copy is an old one with no version, so a redeploy is needed.** |
| 13 | Dev server route accepted `..` in the path (Low, dev only) | A hostile page open in your browser while you run `npm run dev` could try to load files outside `api/`. | Only plain names are accepted. |

## Still open (needs you, or a decision)

| Severity | Weakness | Why it matters | Recommended fix |
|---|---|---|---|
| **High** | **One Google account owns everything**: the sheet with member data, the script, the sending identity and the NOTIFY and Stripe keys. | If it is taken over, the attacker has every member's details and can email all of them as ALSA. | Passkey or authenticator-app 2FA on that account, a second trusted owner on the sheet and script, and a recovery email that is not the same inbox. Same for GitHub, Vercel, Stripe and the domain registrar. |
| **Medium** | **Anyone can sign up anyone else.** There is no email confirmation. | Someone can enter a stranger's address with "email me about events" ticked. That person then gets blasts they never asked for. This is also a compliance problem under NZ's Unsolicited Electronic Messages Act. | Double opt-in: send a "confirm your email" link and only add to the blast list after the click. |
| **Medium** | **Junk sign-ups and messages** can still fill the sheet, because a public form cannot tell a bot from a student. | Polluted member list, wasted time. | Add a bot check (Cloudflare Turnstile is free) and verify it in the script. Needs a CSP change. |
| **Medium** | **Daily email quota can be burned.** Free Gmail allows about 100 emails a day. | At 40 Social welcome emails an hour, a spammer can use the quota up in under three hours and delay the next event blast. | Lower `CONFIRMATION_EMAILS_PER_HOUR` to 20, or move the sender to a Google Workspace account (1,500 a day). |
| **Medium** | **Card testing.** Attackers use small payment forms to check stolen cards. | Stripe fees, disputes, and possibly a flagged account. | Add the Vercel Firewall rule from the README, and switch on Stripe Radar's card-testing rules. |
| **Medium** | **Personal data.** The sheet holds name, email, phone, student ID and UPI. | A privacy-law duty (NZ Privacy Act 2020) and the most valuable thing an attacker could take. | Only collect what you use (drop student ID and UPI if no one needs them). Keep the sheet shared with the fewest people. Say how long you keep it. Export a backup monthly. Add a privacy notice link next to the form. |
| **Low-Med** | **Refunds and disputes are only checked once a day.** | A refunded member can stay "Paid" in the sheet until the next daily check (partial refunds show "Part refunded"). | Look at Stripe before an event if it matters, or add a Stripe webhook later. |
| **Low-Med** | **Sheet access by formula/CSV export.** Cells are protected from formulas, but whoever opens the sheet is trusted. | An exec leaving with access still sees everything. | Review who has the sheet each year; remove ex-execs. |
| **Low** | **Keys.** The Vercel `STRIPE_SECRET_KEY` can do far more than create a payment. `NOTIFY_TOKEN` sits in plain text in `.env.local`. | If either leaks, damage is wider than needed. | Use a restricted Stripe key (PaymentIntents write only) in Vercel; keep `.env.local` out of cloud sync folders; rotate NOTIFY_TOKEN when an exec leaves. |
| **Low** | **Content Security Policy** allows inline styles (needed by the animation library) and images from any https site. | Weakens the defence if an injection bug ever appears. | Acceptable now. Tighten `img-src` to your own domain if you stop using external images. |
| **Low** | **Dev-tool advisories.** `npm audit` shows 0 problems in what ships to visitors, but dev tools (the old Vite/esbuild dev server, the image library, vitest) have known advisories. | They only matter on the machine running `npm run dev` or building the site. | Plan an upgrade to Vite 6 or later. Do not browse untrusted sites while the dev server is running until then. |
| **Low** | **No alerts or backups.** Nobody is told if payments fail, the script errors or the sheet is edited. | Problems are found by members, not you. | Turn on Vercel and Stripe email alerts, set up Apps Script failure emails (Triggers, Failure notifications), and keep sheet version history on. |

## Things that held up

- No secret keys in the repo or in the built site; the Stripe key in the code is the public test key, which is meant to be public.
- Card details never reach your servers (Stripe Elements), and the price and currency are fixed on the server.
- Production dependencies: 0 known vulnerabilities.
- Security headers are set: HSTS, no framing, no sniffing, a strict content policy, camera and microphone off.
- Every external link uses `rel="noreferrer"`, and no page content is built from raw HTML.
- Formula injection in the sheet is blocked, field lengths are capped, and the blast route needs a secret token.

## Before the next deploy

1. Paste `apps-script.gs` into script.google.com, add the `STRIPE_SECRET_KEY` property (restricted, read-only), save, run `setupOnce`, deploy a new version of the same deployment, run `npm run verify-script`, then run `checkPaidRows` once.
2. Send one test contact message and one test Social sign-up, and look for both in the sheet. The script adds any missing new column headers itself.
3. Add the Vercel Firewall rate-limit rule.
4. Turn on 2FA everywhere listed in the first open item.
