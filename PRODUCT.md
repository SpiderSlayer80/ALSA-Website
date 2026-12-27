# Product

Auckland Lankan Students Association (ALSA): the website of a student-run community for Sri Lankan students in Auckland.

> Written by the design agent from the repository (README, `src/data/site.js`, `CLAUDE.md`), not from an interview. Facts marked (inferred) were deduced from the code and assets and should be confirmed by the committee.

## Platform

web

## Stack

React 18 + Vite, deployed on Vercel. Payments through Stripe (test mode until the live key is set). Member data and event emails through a Google Apps Script web app writing to a Google Sheet. Content lives in `src/data/site.js`.

## Users

- **A Sri Lankan student new to Auckland (or new to uni).** Arrives on a phone, usually from Instagram or a friend's message. Wants to know quickly: is this for me, what is on, what does it cost, who are these people. May not have a university login yet.
- **A returning member or committee member.** Checks what is on, sees the gallery, joins or renews.
- **A local Sri Lankan business (inferred).** Looks at the sponsors and the contact route.
- **Students from other cultures who love the food and festivals** (the FAQ says they are welcome).

## Product Purpose

Make a Sri Lankan student in Auckland feel at home within one visit: show the community is real and active, show what is on, and turn interest into a membership (Full, NZD $10 via Stripe, from the day it is paid until 31 December, or Social, free) or an Instagram follow.

## Positioning

"The home away from home for Sri Lankan students in Auckland." Run entirely by students, for students. Founded 2020. Based at the University of Auckland. Students from other universities are welcome to join, but the site does not name or count other universities (owner's decision).

## Operating Context

Student committee, volunteer-maintained, with yearly committee turnover. The README is the handover guide. Events are announced mainly on Instagram (@uoa.alsa). Today the calendar has no upcoming events, so the "between events" state is real.

## Capabilities and Constraints

- Real assets: committee photos, gallery covers 2020 to 2026, two 2026 event posters (Meet and Greet at Albert Park, Avurudu), sponsor logos, lion crest, Sri Lankan and NZ flags.
- No invented facts: no member counts, no event dates, no testimonials beyond the four supplied (attributed quotes, never rewritten).
- Payment is test-mode Stripe. Do not touch keys.
- CSP in `vercel.json` limits third-party domains (Google Fonts and Stripe are allowed).
- Content must stay editable by non-programmers in `site.js`.

## Brand Commitments

- Warm, specific, student voice. No generic "vibrant community" phrasing.
- Never use emoji as icons. Use the custom line icon set in `src/components/icons.jsx`.
- No stat bars, counters or "10,000+ members" style proof.
- Testimonials are verbatim, attributed.
- The hero shows the next event (ticket-stub idea) and falls back honestly when there is none.
- The lion crest and the name ALSA stay.
- **The club's main colours are ALSA blue and yellow (gold).** Every other colour (maroon, saffron, green and so on) is an accent built around those two. Set by the owner.

## Evidence on Hand

Photos of the club in daylight at Albert Park's maroon-and-gold bandstand, at a student union, on a waterfront, and at a Meet and Greet with a Sri Lankan flag. The club's own posters use warm amber and gold, maroon and saffron, Kandyan corner ornament, Sinhala and Tamil script titles, and pinned-photo scrapbook collages.

## Product Principles

1. Show the real people before anything else.
2. Say plainly what it costs and what you get before asking for personal details.
3. Be honest when there is nothing scheduled; give a way to stay close.
4. Everything works on a phone with one thumb.

## Accessibility & Inclusion

Keyboard and screen-reader complete (skip link, focus management, labelled controls). Respect reduced motion. Sinhala and Tamil text must render (web fonts with fallbacks). Contrast 4.5:1 for text. Touch targets 44px on touch devices.
