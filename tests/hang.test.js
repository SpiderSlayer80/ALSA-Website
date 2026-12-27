// The film in the opening has to fill every window, from a small phone to the widest screen there is. It once kept adding
// strips for ever on a very wide screen, which froze the page.
import { describe, expect, it } from 'vitest';
import { hang, sizes } from '../src/behaviours/hang.js';

const greetings = ['Hello', 'ආයුබෝවන්', 'வணக்கம்'].map(word => ({ word }));
const shots = Array.from({ length: 12 }, (_, no) => ({ no }));
const wordsIn = (width, height) => ({ wordsTop: height * 0.3, wordsEnd: height * 0.75, wordsLeft: 60, row: 400 });

const PHONES = [[240, 432], [320, 568], [390, 844], [600, 960]];
const WIDE = [[568, 320], [932, 430], [1280, 720], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [5120, 1440], [7680, 2160]];

describe('the film', () => {
  it.each([...PHONES.map(size => [...size, true]), ...WIDE.map(size => [...size, false])])(
    'fills a window of %i by %i from one side to the other',
    (width, height, phone) => {
      const { strips } = hang(width, height, { phone, words: wordsIn(width, height), shots, greetings });
      expect(strips.length).toBeGreaterThan(1);
      expect(strips.length).toBeLessThan(30);
      const hanging = strips.filter(strip => !strip.flip); // the strip across a phone lies the other way
      for (const y of [0, height / 2, height]) {
        const sides = hanging.map(({ path, mm }) => {
          const [x] = path.at(((y + 40) / (height + 80)) * path.L);
          return [x - 17.5 * mm, x + 17.5 * mm];
        });
        expect(Math.min(...sides.map(([left]) => left))).toBeLessThanOrEqual(1);
        expect(Math.max(...sides.map(([, right]) => right))).toBeGreaterThanOrEqual(width - 1);
      }
    },
  );
  it('has strips on the right that never get too narrow to see', () => {
    const { strip, widthOf, toNext } = sizes(5120, 1440, false, wordsIn(5120, 1440));
    for (const k of [3, 8, 20]) {
      expect(widthOf(k)).toBeGreaterThan(strip * 0.4);
      expect(toNext(k)).toBeGreaterThan(0);
    }
  });
});
