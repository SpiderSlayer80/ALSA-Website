// The bar is clear over the opening and solid after it, and its Join button comes along once the first one is gone.
import { $, whileSeen } from '../utils/dom';

export default function start(bar, { signal }) {
  const scrolled = () => bar.toggleAttribute('data-stuck', window.scrollY > 24);
  scrolled();
  window.addEventListener('scroll', scrolled, { signal, passive: true });

  const first = $('.hero .act .btn');
  if (!first) {
    bar.setAttribute('data-far', '');
    return;
  }
  whileSeen(first, seen => {
    const passed = !seen && first.getBoundingClientRect().top < 80;
    bar.toggleAttribute('data-far', passed);
  }, signal, { rootMargin: '-72px 0px 0px' });
}
