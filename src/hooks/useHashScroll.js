// Opening a link such as /#contact: the sections load after the page does, so the browser finds nothing to
// jump to. Wait for the target, scroll to it, and correct once more as the sections above it settle.
// Stops as soon as the visitor scrolls, taps or types.
import { useEffect } from 'react';

export default function useHashScroll() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return undefined;
    let timer = null;
    let tries = 0;
    let hits = 0;
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const stop = () => {
      clearTimeout(timer);
      events.forEach(e => window.removeEventListener(e, stop));
    };
    const attempt = () => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ block: 'start' }); hits += 1; }
      if (hits < 4 && tries++ < 40) timer = setTimeout(attempt, 300);
      else stop();
    };
    events.forEach(e => window.addEventListener(e, stop, { passive: true }));
    attempt();
    return stop;
  }, []);
}
