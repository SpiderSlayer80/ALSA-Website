// Is motion on? It is off for people whose device asks for less of it. Then <html> has the class "still", the film in the
// opening stands still, and nothing moves by itself.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const watchers = new Set();

export const motion = {
  on: !calm.matches,

  // Calls `watch` now and every time the device's setting changes, until `signal` aborts.
  watch(watch, signal) {
    watchers.add(watch);
    signal?.addEventListener('abort', () => watchers.delete(watch));
    watch(motion.on);
  },
};

const mark = () => document.documentElement.classList.toggle('still', !motion.on);
calm.addEventListener('change', () => {
  motion.on = !calm.matches;
  mark();
  watchers.forEach(watch => watch(motion.on));
});
mark();
