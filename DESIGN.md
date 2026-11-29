# Design system: ALSA blue and gold, built like a flag

## Colour
- **Main colours (always dominant):** ALSA blue `#0d2660` (deep `#081a45`, darkest `#050f2b`, bright club blue `#1a4db8`, pale tint `#eaf0fb`) and ALSA gold `#f5b800`.
- **Accents (small amounts only):** maroon `#8d153a` (the Albert Park bandstand and the flag field), saffron `#eb7400` and green `#00534e` (the flag's hoist bars).
- Sections are flat fields: blue, deep navy, bright blue, gold, white, or pale blue tint. Text on gold is navy; text on blue is white or gold.

## Structure
- **The rail:** two thin vertical bars (green and saffron) at the left edge, like the flag's hoist. A navy fill grows down the saffron bar as the page is read. On phones it is a strip across the top.
- **Lattice border:** the bandstand's fretwork unit (a four-point star with a dot at each corner) repeated in whole units along section tops (`.lattice`) and used as bullets. Defined once as `--lattice` in `src/styles/site.css`.
- **Pinned photographs:** real photos in white frames with a gold tape strip and a slight tilt, like the club's own scrapbook posters (hero, events, gallery). The hero is a pinned scroll story, "The Season": it holds the screen for about two screens of scrolling while four columns of photographs from the current season drift past in opposite directions (on phones, tablets and laptops under 1280px wide it is a separate layout: a clean area of three or four small photo columns on top and a slim white sheet at the bottom with only the greeting, headline, a one-line description and the two buttons; the next-event ticket and sun disc only show on desktop and tall tablets), and one white poster card in the middle changes its big words as you go (A home away from home → Meet people → Celebrate → Play → Come along), with Instagram-style story bars along its top. Colour is blue, gold and white only: ALSA bright blue field with a large gold lattice pattern, a solid gold "sun" disc with a dashed ring behind the card (hidden on small screens), a white card with deep-blue type, blue Join button, and a deep-blue next-event ticket with a gold stub. The hero colours are the `--h-*` variables at the top of the hero block in `site.css`. The photos carry no name tags or captions. They are bright, busy, active shots, mostly daytime and with big groups (the full futsal turnout, the Waka Ama crews, the bouquet table, the Avurudu bun game), in portrait, square and landscape tiles (`ar` per tile). Display type is Bricolage Grotesque 800; there is no script face. Scrolling only writes one CSS variable (`--p`) on the hero; the columns and bars are pure CSS from it (`Hero.jsx`, `.hero*`/`.wall-*`/`.field-*` in `site.css`). With reduced motion there is no pinning and no story: a static wall and the first card. Words are `HERO_CHAPTERS` and photos are `HERO_WALL` in `src/data/site.js` (files `src/Photos/hero-*.jpg`, 640px wide; six tiles per column so they always cover the screen; avoid sponsor banners in frame). All 24 wall photos are different, from any year; nobody should be pictured who asked not to be (the Avurudu pink-saree photos were removed at a member's request). Swap in each new season's photos.

## Type
- Display: Bricolage Grotesque 800, tight tracking, left-aligned. One calligraphic accent (Pinyon Script) borrowed from the New Year poster, used on a single phrase. Body: Figtree. Sinhala and Tamil: Noto Sans Sinhala and Noto Sans Tamil.

## Motion
- Ease-out curves `cubic-bezier(0.23, 1, 0.32, 1)`; press feedback `scale(0.97)` on every button; hover effects only on devices with a mouse; entrances are one short rise per group, staggered 60ms; no entrance animation on anything used many times a day; reduced motion keeps state changes and drops movement.

## Rules
- No emoji as icons (use `src/components/icons.jsx`). No stat bars or counters. Testimonials verbatim.
