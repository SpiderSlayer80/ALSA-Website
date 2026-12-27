// Small helpers the behaviours share.
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));

// Calls `then(true or false)` every time `node` comes into view or leaves it.
export function whileSeen(node, then, signal, options) {
  const observer = new IntersectionObserver(entries => then(entries[entries.length - 1].isIntersecting), options);
  observer.observe(node);
  signal.addEventListener('abort', () => observer.disconnect());
}

// Calls `then` whenever the size of `node` changes, and once at the start.
export function onResize(node, then, signal) {
  const observer = new ResizeObserver(() => then());
  observer.observe(node);
  signal.addEventListener('abort', () => observer.disconnect());
}
