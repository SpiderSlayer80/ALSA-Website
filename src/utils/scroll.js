// Smooth-scrolls to a section ("#join"). Done by hand because hash links can be blocked when the site is shown
// inside another page. Returns false when the section is not on the page yet, so the link can do its usual thing.
export function scrollToHash(href) {
  const el = document.querySelector(href);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return Boolean(el);
}
