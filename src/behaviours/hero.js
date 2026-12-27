// The movement of the opening. The greeting rolls away letter by letter like film, one column up and the next one
// down, and at the same moment the film behind it moves on by one frame.
// The words and the photos come from HERO in src/data/site.js; film.js draws the film.
import { HERO } from '../data/site';
import { $, $$, onResize } from '../utils/dom';
import { motion } from '../utils/motion';
import { middlePhotoUrl, photoUrl, smallPhotoUrl, tinyPhotoUrl } from '../utils/photoUrl';
import { film } from './film';
import { hang, sizes } from './hang';

const GREETINGS = HERO.greetings;
const HOLD = 3900; // every greeting stays this long, in milliseconds
const ROLL = 820; // how long a letter takes to roll away
const WAIT = 46; // the next letter starts this much later
const FACE = 'Yaldevi, "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif';
const [RISE, DROP] = [1.01, 0.245]; // how far Yaldevi reaches above and below its line, for browsers that cannot say

// Turned sideways, a phone gets the laptop's layout.
const isPhone = () => window.matchMedia('(max-width: 899px) and (max-aspect-ratio: 11/10)').matches;

// What is printed in gold along the edge of the film.
const EDGES = GREETINGS.flatMap(({ word }) => ['ALSA', word]);
// `src` gets the width in pixels that a photo needs on the film.
const SHOTS = HERO.photos.map(({ photo, y }, i) => ({
  src: wide => {
    if (wide > 800 && !navigator.connection?.saveData) return middlePhotoUrl(photo) || photoUrl(photo);
    return wide < 460 ? tinyPhotoUrl(photo) : smallPhotoUrl(photo);
  },
  y: y / 100,
  edge: EDGES[(i >> 1) % EDGES.length],
  no: i,
}));

// ─── The greeting ─────────────────────────────────────────────────────────────
// All greetings get the same width and stand on one shared line, so none of them is bigger than another.
function greeting(box, said, signal) {
  const ruler = document.createElement('canvas').getContext('2d');
  let spots = [];
  let height = 0;
  let now = 0;

  const place = (node, k) => {
    const { size, left, top } = spots[k];
    Object.assign(node.style, { fontSize: `${size}px`, left: `${left}px`, top: `${top}px` });
    return node;
  };

  // Measures every greeting for the space there is. Returns true when the height changed.
  function fit() {
    const biggest = parseFloat(getComputedStyle(box).fontSize);
    const room = box.clientWidth * 0.985;
    ruler.font = `700 200px ${FACE}`;
    ruler.letterSpacing = '-2px';
    const measured = GREETINGS.map(({ word }) => {
      const m = ruler.measureText(word);
      const { fontBoundingBoxAscent: rise = RISE * 200, fontBoundingBoxDescent: drop = DROP * 200 } = m;
      const size = Math.min((room / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) * 200, biggest);
      const scale = size / 200;
      return {
        size,
        left: m.actualBoundingBoxLeft * scale,
        up: m.actualBoundingBoxAscent * scale,
        down: m.actualBoundingBoxDescent * scale,
        base: size / 2 + ((rise - drop) / 2) * scale,
      };
    });
    const up = Math.max(...measured.map(m => m.up)) + 2;
    const down = Math.max(...measured.map(m => m.down)) + 3;
    const before = height;
    height = Math.ceil(up + down);
    spots = measured.map(m => ({ ...m, top: up - m.base }));
    box.style.height = `${height}px`;
    $$('b:not(.bit)', box).forEach(node => place(node, now));
    return height !== before;
  }

  // A word cut into its letters, with how far each one stands from the start of the word.
  function letters(node) {
    const text = node.firstChild;
    const start = node.getBoundingClientRect().left;
    const range = document.createRange();
    const parts = window.Intl?.Segmenter
      ? [...new Intl.Segmenter(node.lang, { granularity: 'grapheme' }).segment(text.data)]
      : [{ segment: text.data, index: 0 }];
    return parts.map(({ segment, index }) => {
      range.setStart(text, index);
      range.setEnd(text, index + segment.length);
      return { segment, x: range.getBoundingClientRect().left - start };
    });
  }

  function next() {
    const k = (now + 1) % GREETINGS.length;
    const old = $('b:not(.bit)', box);
    const fresh = document.createElement('b');
    fresh.lang = GREETINGS[k].lang;
    fresh.textContent = GREETINGS[k].word;
    fresh.style.visibility = 'hidden';
    box.append(place(fresh, k));

    const far = height + 8;
    const pieces = [];
    const send = (node, at, from, to) =>
      letters(node).forEach(({ segment, x }, i) => {
        const piece = place(document.createElement('b'), at);
        const side = i % 2 ? -1 : 1;
        piece.className = 'bit';
        piece.lang = node.lang;
        piece.textContent = segment;
        piece.style.left = `${spots[at].left + x}px`;
        box.append(piece);
        pieces.push(piece);
        piece.animate([{ transform: `translateY(${from * side}px)` }, { transform: `translateY(${to * side}px)` }], {
          duration: ROLL,
          delay: i * WAIT,
          easing: 'cubic-bezier(.77, 0, .175, 1)',
          fill: 'both',
        });
      });
    send(old, now, 0, -far);
    send(fresh, k, far, 0);
    old.remove();
    now = k;

    setTimeout(() => {
      if (!signal.aborted) said.textContent = GREETINGS[k].said;
    }, ROLL * 0.62);
    setTimeout(() => {
      fresh.style.visibility = '';
      pieces.forEach(piece => piece.remove());
    }, ROLL + WAIT * 5);
  }

  // Put everything back the way React drew it.
  const first = $('b', box);
  signal.addEventListener('abort', () => {
    first.removeAttribute('style');
    box.removeAttribute('style');
    box.replaceChildren(first);
    said.textContent = GREETINGS[0].said;
  });

  return { fit, next };
}

// ─── Start ────────────────────────────────────────────────────────────────────
// `onPlain` is called when this browser cannot draw the film: Hero.jsx then shows two plain strips instead.
export default async function start(hero, { signal, onPlain }) {
  const box = $('.hi', hero);
  const act = $('.act', hero);

  // The greetings are measured, so their lettering has to be here first. Never wait long for it, and start without it
  // when it cannot be downloaded.
  await Promise.race([
    Promise.all(GREETINGS.map(({ word }) => document.fonts.load('700 40px Yaldevi', word))).catch(() => {}),
    new Promise(done => { setTimeout(done, 1800); }),
  ]);
  if (signal.aborted) return;

  const hello = greeting(box, $('.said', hero), signal);
  const down = y => y - hero.getBoundingClientRect().top;
  const words = () => ({
    wordsTop: down(box.getBoundingClientRect().top),
    wordsEnd: down(act.getBoundingClientRect().bottom),
    wordsLeft: box.getBoundingClientRect().left - hero.getBoundingClientRect().left,
    row: [...act.children].reduce((sum, button) => sum + button.offsetWidth, 4 + (parseFloat(getComputedStyle(act).columnGap) || 0)), // both buttons next to each other, and a little for rounding
  });

  // The words keep to the frame behind them. A few times, because narrower words can stand taller.
  let plain = false;
  const fit = () => {
    hero.style.removeProperty('--room');
    hello.fit();
    if (plain || isPhone()) return;
    for (let i = 0; i < 3; i++) {
      hero.style.setProperty('--room', `${sizes(hero.offsetWidth, hero.offsetHeight, false, words()).room}px`);
      hello.fit();
    }
  };
  const goPlain = () => {
    plain = true;
    fit();
    onPlain();
  };
  fit();

  // On a phone the opening is as tall as the screen, and never so short that the film cannot be seen.
  const setHeight = () => {
    const least = Math.min(844, Math.ceil(words().wordsEnd + Math.max(310, window.innerWidth * 0.95)));
    hero.style.height = isPhone() ? `${Math.max(window.innerHeight, least)}px` : '';
  };
  setHeight();
  signal.addEventListener('abort', () => {
    hero.style.height = '';
    hero.style.removeProperty('--room');
  });

  await new Promise(done => { setTimeout(done); }); // the words are up: let the page answer before the film starts
  if (signal.aborted) return;
  const strips = film($('.film', hero), {
    signal,
    allowed: () => motion.on,
    onLost: goPlain,
    layout: (width, height) => hang(width, height, { phone: isPhone(), words: words(), shots: SHOTS, greetings: GREETINGS }),
  });
  if (!strips) goPlain();

  let width = window.innerWidth;
  window.addEventListener('resize', () => {
    // a phone also says "resize" when its address bar slides away: leave the page alone then
    if (isPhone() && window.innerWidth === width) return;
    width = window.innerWidth;
    fit();
    setHeight();
    strips?.refit();
  }, { signal });
  onResize(box, () => {
    if (!hello.fit()) return;
    setHeight();
    strips?.refit();
  }, signal);

  // One rhythm for the whole opening: the greeting and the film move on together.
  let timer = 0;
  motion.watch(on => {
    clearInterval(timer);
    strips?.wake();
    if (!on) return;
    timer = setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight * 0.8) return;
      hello.next();
      strips?.advance(1050);
    }, HOLD);
  }, signal);
  signal.addEventListener('abort', () => clearInterval(timer));
}
