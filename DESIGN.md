# Design

The committee chose this design in December 2026. The page opens on strips of movie film, with photos from real nights and matches running through them and a hello in three languages. Then it calms down. Every section below is one flat colour with one thing to do in it. Joining comes first, then what’s coming up, then the photos, because that is the order the club needs. Culture comes from the people, the clothes and the three greetings. It never comes from patterns, flowers, elephants or temples.

**The film belongs to the opening only.** We once had it everywhere, with a cinema, credits and an empty frame for the reader, and it was too much.

It is for students aged 17 to 25, mostly on phones, mostly arriving from Instagram.

## Few words

A heading says what the section is: "Sign up", "Coming up", "Photos". No line underneath that explains it. Prices and what a membership includes are one tap away in the form, and answers stay closed until somebody opens them. If a sentence can go, it goes.

## Colour

Navy, gold, cream and white. The values are at the top of `src/styles/base.css`.

| Name | Value | For |
|---|---|---|
| `--navy`, `--royal` | `#13206b` `#2b41b0` | the opening, photos, the team, words on light, buttons on gold |
| `--gold`, `--gold-lit` | `#ffbf1f` `#ffd054` | the main button, "Sign up", "First time?", tickets |
| `--cream`, `--warm` | `#fff1cf` `#fffaf0` | "Coming up", the questions, words on navy, the forms |
| `--white` | `#ffffff` | the sponsors, because their pictures are made for white |
| `--film` | `#0b1240` | the film itself |

- Two sections next to each other never have the same colour. Don't make a second white one: a lot of white looked like a hospital.
- Words on gold and cream are navy. Gold words only on navy.
- No colour belongs to one language or one greeting.

## Type

Yaldevi for anything that shows off (it has Latin, Sinhala and Tamil letters that match), Hanken Grotesk for reading. Both are in `src/fonts/`. Section headings are `--t1`, or a little smaller when they are a whole sentence. Only the greeting, "Sign up", the month on the big ticket and "Say hi" go bigger. No small label above a heading, and no spaced-out capitals.

## The parts

- **The opening.** Film with rounded holes, ALSA and frame numbers printed on the edge, a slight tilt. The greeting sits in one big frame and rolls over at the same moment as the film moves on.
- **Sign up.** The biggest words after the opening, two buttons exactly as wide as the words, and everybody next to them.
- **Tickets.** One for each thing in the year, and the stub tears off. The next one is big, and it is also the second button in the opening. After joining you get one with your name on it.
- **Photos.** Pick a year and every event of it is in view, each with a thumbnail and its name. Nobody has to drag anything to find an album.
- **First time?** Five worries as messages. Pick one and the club writes back. On a phone it's a chat that fits on one screen: your worry on the right, the photo and the answer in one message, and the other four in an even block underneath. No tall stack of uneven bubbles, and the answer is always in view after a tap.
- **Questions.** Closed until somebody opens one. The words that matter in an answer are bold. No highlighter.
- **The team.** Everybody in a photo of the same size, team by team, nobody bigger than the rest.
- **Sponsors.** Their own banners and logos, whole and big enough to read.
- **Say hi.** The harbour in the evening with a waka crew, and Instagram, Facebook and email as icons.

Each of these turns up once. Before adding a new idea, see if one of them already does the job.

## Photos

Groups only, and nobody singled out. The one exception is the committee: each of them has a small portrait with a name and a role in the team section. No names on other people, no drinks, no food as the subject, no photo twice. Bright pictures of people doing something win over posed ones. Words and buttons stay off faces.

## Motion

- Only the opening moves by itself. Everything else answers the visitor.
- There is no pause button, the committee had it taken out. The opening stands still for anyone whose phone or computer asks for less motion (`src/utils/motion.js`), and everything is still there, finished. That setting is now the only way to stop it, so never make anything else move by itself.
- On a slow device the film gets lighter by itself, in steps, and in the end it stands still (`EFFORTS` in `src/behaviours/film.js`).
- Pressing: `scale(0.97)`. Opening and closing: under 300 ms on `--out`. Sections don't fade in as you scroll.

## Any device

- From 240 px wide to a 5120 px screen, upright or on its side, with letters at more than one and a half times their size, and without a graphics card.
- The page stops growing at 2560 px and stays in the middle. Use `var(--vw)` instead of `vw` for anything that grows with the window, or it won't.
- Safari 15 and Chrome 100 are the oldest browsers it is made for. What they need is in `src/styles/older.css`. Anything older gets a few words and a link to Instagram.
- Things to press are at least 44 px. Hover is only ever an extra.

## Don't bring back

Film, cinema or credits below the opening. A pause button. Stat counters, testimonials, name tags on photos, single portraits outside the team, emoji as icons, a 3D scene, a wall of flags. New Sinhala or Tamil words need somebody who reads the script to check them first.

## Files

`src/styles/site.css` lists the styles, one file per section. `src/behaviours/` has the movement under the same names. The film is `film.js` (it draws) and `filmShaders.js`, and `hang.js` works out where the strips go for every window.
