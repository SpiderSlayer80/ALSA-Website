// Coming up: hangs every small ticket in the strip from a corner of the one before it, so the joints stay joined.
// It measures the strip again on every size change, and once the fonts are ready. Tearing is React state in Events.jsx.
import { $, $$, onResize } from '../utils/dom';

const RADIAN = Math.PI / 180;

export default function start(root, { signal }) {
  const strip = $('.strip', root);
  const items = $$('.tix', strip);

  function lay() {
    // Where each ticket starts, and its tilt in radians.
    const boxes = items.map(node => ({
      node,
      x: node.offsetLeft,
      y: node.offsetTop,
      w: node.offsetWidth,
      h: node.offsetHeight,
      a: (parseFloat(getComputedStyle(node).getPropertyValue('--a')) || 0) * RADIAN,
    }));

    // A point (x, y) on a ticket, after its tilt, on the page. `p.px` and `p.py` is where the ticket is hung from.
    const pointOn = (p, x, y) => [
      p.px + x * Math.cos(p.a) - y * Math.sin(p.a),
      p.py + x * Math.sin(p.a) + y * Math.cos(p.a),
    ];

    // A ticket next to the one before it hangs from that one's right edge; one below it hangs from its bottom edge.
    let run = [];
    const runs = [];
    boxes.forEach((box, j) => {
      const prev = boxes[j - 1];
      const beside = prev && Math.abs(prev.y - box.y) < 2;
      const below = prev && Math.abs(prev.x - box.x) < 2;
      box.px = box.x;
      box.py = box.y;
      if (beside) {
        const top = box.a < prev.a;
        const corner = pointOn(prev, prev.w, top ? 0 : prev.h);
        if (top) {
          [box.px, box.py] = corner;
        } else {
          box.px = corner[0] + box.h * Math.sin(box.a);
          box.py = corner[1] - box.h * Math.cos(box.a);
        }
      } else if (below) {
        const left = box.a > prev.a;
        const corner = pointOn(prev, left ? 0 : prev.w, prev.h);
        if (left) {
          [box.px, box.py] = corner;
        } else {
          box.px = corner[0] - box.w * Math.cos(box.a);
          box.py = corner[1] - box.w * Math.sin(box.a);
        }
      }
      if (beside || below) {
        run.push(box);
      } else {
        run = [box];
        runs.push(run);
      }
    });

    // Each run sits in the middle of the room it was given. What comes next starts below the lowest corner.
    let lowest = 0;
    for (const group of runs) {
      const corners = group.flatMap(box => [
        pointOn(box, 0, 0)[0],
        pointOn(box, box.w, 0)[0],
        pointOn(box, 0, box.h)[0],
        pointOn(box, box.w, box.h)[0],
      ]);
      const left = Math.min(...group.map(box => box.x));
      const right = Math.max(...group.map(box => box.x + box.w));
      const shift = (left + right - Math.min(...corners) - Math.max(...corners)) / 2;
      for (const box of group) {
        lowest = Math.max(lowest, pointOn(box, 0, box.h)[1], pointOn(box, box.w, box.h)[1]);
      }
      for (const box of group) {
        const moveX = (box.px - box.x + shift).toFixed(2);
        const moveY = (box.py - box.y).toFixed(2);
        const tilt = (box.a / RADIAN).toFixed(3);
        box.node.style.setProperty('transform', `translate(${moveX}px, ${moveY}px) rotate(${tilt}deg)`);
      }
    }
    strip.style.marginBottom = Math.max(0, Math.ceil(lowest - strip.offsetTop - strip.offsetHeight)) + 'px';
  }

  // Undo everything when the section stops, so a second start begins from a clean page.
  signal.addEventListener('abort', () => {
    items.forEach(node => node.style.removeProperty('transform'));
    strip.style.removeProperty('margin-bottom');
  });

  lay(); // before the page is first drawn, so nothing below the tickets has to move
  onResize(strip, lay, signal);
  document.fonts?.ready.then(() => {
    if (!signal.aborted) lay();
  });
}
