// How the film hangs in the opening, for every size of window. Only sums: film.js draws the result.
import { clamp } from '../utils/dom';
import { curve } from './film';

// The frame round the greeting, five holes tall, in millimetres of film: how wide the strip is, the picture along
// it, the picture across it, and from one frame to the next.
const HOLE = 4.75;
const BIG_FRAME = [35, 22.55, 26.2, 5 * HOLE];
const TALLER_FRAME = [35, 22.55 + HOLE, 26.2, 6 * HOLE];
const BAR = 64; // how far down the logo and the menu reach
const SHADE = 0.8; // how dark a shadow one strip throws on the strip behind it

// Laptop: strips side by side. The first ones on the left are big and dark and carry the greeting; to the right of
// them the light is on and photos run past, each strip hanging a little further back than the one before.
// Phone: the photo strips fill the screen, and the greeting sits on one wide strip that lies across them.
export function sizes(width, height, phone, { wordsTop, wordsEnd, wordsLeft, row }) {
  // the first strip with photos: on a very big screen it is as wide as four photos on top of each other allow
  const strip = phone ? Math.max(width * 0.84, 190) : Math.min(width * 0.345, Math.max(640, height * 0.47));
  const lean = phone ? 0.12 : 0.15;
  // how far strip k, hung at x, has swung sideways at height y
  const swing = (k, x, y) => x - (y - height / 2) * lean + Math.sin((y / height) * Math.PI * 1.15 + k * 1.7) * strip * 0.09;

  // Laptop: the frame behind the words holds all of them, with clear space on every side. So its strip is as big as the
  // words need, and it hangs so far to the left that no word touches the holes. The photos get the rest of the window.
  let big = strip * 1.8;
  let middle = width * 0.44;
  let room = 0;
  if (!phone) {
    const clear = Math.max(20, width * 0.018);
    const [, tall, wide] = BIG_FRAME.map(mm => mm / 35);
    const sway = [0, 0.25, 0.5, 0.75, 1].map(part => swing(-1, 0, wordsTop + (wordsEnd - wordsTop) * part));
    const [least, most] = [Math.min(...sway), Math.max(...sway)];
    big = Math.max(big, (row + 2 * clear + most - least) / wide, ((wordsEnd - wordsTop) / 2 + clear) / ((tall - wide * lean) / 2));
    const gap = (big + strip) / 2 - strip * 0.04;
    const furthest = wordsLeft - clear + (big * wide) / 2 - most; // any further right and the holes come under the words
    const nearest = wordsLeft + row + clear - (big * wide) / 2 - least; // any further left and the buttons don't fit
    const hung = Math.max(nearest, Math.min(width * 0.69 - gap, furthest));
    middle = hung + gap;
    room = Math.floor(hung + (big * wide) / 2 + least - clear); // how far the words may reach
  }

  // Strip 0 is the first one with photos, 1, 2 ... hang to its right, -1, -2 ... to its left. To the right every strip
  // is narrower than the one before, but never narrower than the fourth, or a very wide screen would never be full.
  const widthOf = k => (k === -1 ? big : strip * (k < 0 ? 1.8 : 0.78 ** Math.min(k, 3)));
  const toNext = k => (widthOf(k) + widthOf(k + 1)) / 2 - strip * 0.04; // they overlap a little
  return { strip, middle, lean, room, widthOf, toNext, swing };
}

// `words` is where the greeting, the sentence and the buttons are, `shots` the photos, `greetings` the three words.
export function hang(width, height, { phone, words, shots, greetings }) {
  const { wordsTop, wordsEnd } = words;
  const { strip, middle, lean, widthOf, toNext, swing } = sizes(width, height, phone, words);
  const reach = (height * lean) / 2;
  const all = [];
  for (let k = 0, x = middle; x - widthOf(k) / 2 - reach < width; x += toNext(k), k++) all.unshift({ k, x });
  for (let k = -1, x = middle - toNext(-1); x + widthOf(k) / 2 + reach > 0; k--, x -= toNext(k)) all.push({ k, x });
  const lit = all.map(({ k }) => k).filter(k => phone || k >= 0).sort((a, b) => a - b);

  const strips = all.map(({ k, x }) => {
    const mm = widthOf(k) / 35;
    const odd = k & 1;
    const path = curve(-40, height + 40, y => [swing(k, x, y), y], 140);
    const shared = {
      turn: true,
      mm,
      path,
      shade: SHADE,
      sheen: v => Math.exp(-(((v - 0.3 - odd * 0.3) * 4.5) ** 2)), // the bend that catches the light
    };
    const i = lit.indexOf(k);
    if (i < 0) {
      // a dark strip: empty frames that stop exactly round the greeting, with the greeting on their edge
      const names = [0, 2, 1].map((g, n) => ({ edge: greetings[g].word, no: 20 - n }));
      const rest = along(path, (wordsTop + wordsEnd) / 2) - (BIG_FRAME[3] * mm) / 2;
      // in a low window the line above the frame would run through the logo and the menu: there the frame gets one
      // hole taller, and that line leaves the screen
      const [px, py, dx, dy] = path.at(Math.max(0, rest));
      const low = py + (px * dx) / dy - mm < BAR;
      return {
        ...shared,
        geo: low ? TALLER_FRAME : BIG_FRAME,
        frames: names,
        stops: true,
        way: -1,
        speed: 0,
        rest: low ? rest - HOLE * mm : rest,
      };
    }
    // every second photo goes on every second strip, and a third strip starts three photos later
    const mine = shots.filter((_, n) => n % Math.min(2, lit.length) === i % 2);
    const frames = mine.map((_, n) => mine[(n + (i > 1 ? 3 : 0)) % mine.length]);
    const top = phone ? wordsEnd + 40 + (5.3 * width) / 36 : 74;
    return { ...shared, frames, speed: (odd ? -30 : 30) * (widthOf(k) / strip), rest: k ? 0 : top + 40 };
  });

  if (!phone) {
    const tilt = 0.35; // the light comes in at an angle
    const length = Math.hypot(1, tilt);
    const edge = (middle - strip / 2 + (height / 2) * tilt) / length;
    return {
      strips,
      spot: [width * 0.86, height * 0.58, width * 0.3, height * 0.62],
      dusk: [1 / length, tilt / length, edge - strip * 0.6, edge + strip * 0.06],
    };
  }

  const mm = clamp(width / 36, 7.4, 12);
  const deep = (wordsEnd + 16) / mm + 12;
  const frame = Math.ceil((width / mm + 3) / 4.75) * 4.75; // a whole number of holes
  const line = wordsEnd + 16 + 5.3 * mm - (deep * mm) / 2;
  const slope = -0.045;
  strips.push({
    geo: [deep, frame - 1.8, deep - 10.6, frame],
    mm,
    path: curve(-40, width + 40, x => [x, line + (x - width / 2) * slope + (x / width - 0.5) ** 2 * 10], 40),
    frames: greetings.map(({ word }, n) => ({ edge: word, no: 20 + n })),
    stops: true,
    way: 1,
    rest: width / 2 + 40 - (frame * mm) / 2,
    zone: 1, // smears on its own, apart from the photo strips
    flip: true,
    shade: SHADE,
    sheen: () => 0.12,
  });
  return {
    strips,
    split: [-slope, 1, wordsEnd + 16 + 5.3 * mm - (width / 2) * slope],
    spot: [width * 0.62, (wordsEnd + height) / 2 + 30, width * 0.75, height * 0.3],
    dusk: [0.05, 0.999, wordsEnd - 46, wordsEnd + 40],
  };
}

// How far along a hanging strip the height `y` is.
function along(path, y) {
  let s = 0;
  while (s < path.L && path.at(s)[1] < y) s += 2;
  return s;
}
