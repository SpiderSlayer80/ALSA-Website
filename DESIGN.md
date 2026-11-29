# Design system: ALSA blue and gold, built like a flag

## Colour
- **Main colours (always dominant):** ALSA blue `#0d2660` (deep `#081a45`, darkest `#050f2b`, bright club blue `#1a4db8`, pale tint `#eaf0fb`) and ALSA gold `#f5b800`.
- **Accents (small amounts only):** maroon `#8d153a` (the Albert Park bandstand and the flag field), saffron `#eb7400` and green `#00534e` (the flag's hoist bars).
- Sections are flat fields: blue, deep navy, bright blue, gold, white, or pale blue tint. Text on gold is navy; text on blue is white or gold.

## Structure
- **The rail:** two thin vertical bars (green and saffron) at the left edge, like the flag's hoist. A navy fill grows down the saffron bar as the page is read. On phones it is a strip across the top.
- **Lattice border:** the bandstand's fretwork unit (a four-point star with a dot at each corner) repeated in whole units along section tops (`.lattice`) and used as bullets. Defined once as `--lattice` in `src/styles/site.css`.
- **Pinned photographs:** real photos in white frames with a gold tape strip and a slight tilt, like the club's own scrapbook posters (hero, events, gallery). The hero is a pinned scroll story, "The Season": it holds the screen for about two screens of scrolling while four columns of photographs from the current season drift past in opposite directions (two columns on phones, tablets, laptops under 1280px wide and tall or square screens), and one gold poster card in the middle changes its big words as you go (A home away from home â†’ Meet people â†’ Celebrate â†’ Play â†’ Come along), with Instagram-style story bars along its top. The card keeps the way in at every step (Join, what's on, the next-event ticket) and a lion badge in blue on its corner. The photos are close, bright 4:5 crops of faces, never wide crowd shots. Display type is Bricolage Grotesque 800; there is no script face. Scrolling only writes one CSS variable (`--p`) on the hero; the columns and bars are pure CSS from it (`Hero.jsx`, `.hero*`/`.wall-*` in `site.css`). With reduced motion there is no pinning and no story: a static wall and the first card. Words are `HERO_CHAPTERS` and photos are `HERO_WALL` in `src/data/site.js` (files `src/Photos/hero-*.jpg`, 520px wide, 4:5, cut tight around the people; avoid sponsor banners in frame). Swap in each new season's photos.

## Type
- Display: Bricolage Grotesque 800, tight tracking, left-aligned. One calligraphic accent (Pinyon Script) borrowed from the New Year poster, used on a single phrase. Body: Figtree. Sinhala and Tamil: Noto Sans Sinhala and Noto Sans Tamil.

## Motion
- Ease-out curves `cubic-bezier(0.23, 1, 0.32, 1)`; press feedback `scale(0.97)` on every button; hover effects only on devices with a mouse; entrances are one short rise per group, staggered 60ms; no entrance animation on anything used many times a day; reduced motion keeps state changes and drops movement.

## Rules
- No emoji as icons (use `src/components/icons.jsx`). No stat bars or counters. Testimonials verbatim.
