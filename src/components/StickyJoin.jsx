// StickyJoin — a small "Join ALSA" pill that floats at the bottom-right of phone screens once the
// hero has scrolled away, and hides again while the Join section or the footer (which has its own
// Join button) is on screen. On desktop the nav carries a Join button, so this stays hidden there
// (see site.css).
import { useEffect, useState } from 'react';

export default function StickyJoin() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let io = null;
    let retry = null;
    let tries = 0;

    // The sections load lazily, so wait (briefly) until both exist before observing them.
    const init = () => {
      const home = document.getElementById('home');
      const join = document.getElementById('join');
      const footer = document.querySelector('footer');
      if (!home || !join || !footer) {
        if (tries++ < 40) retry = setTimeout(init, 300);
        return;
      }
      let homeVisible = true;
      let joinVisible = false;
      let footerVisible = false;
      io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.target === home) homeVisible = e.isIntersecting;
          if (e.target === join) joinVisible = e.isIntersecting;
          if (e.target === footer) footerVisible = e.isIntersecting;
        });
        setShow(!homeVisible && !joinVisible && !footerVisible);
      }, { threshold: 0.05 });
      io.observe(home);
      io.observe(join);
      io.observe(footer);
    };
    init();

    return () => {
      if (retry) clearTimeout(retry);
      if (io) io.disconnect();
    };
  }, []);

  return (
    <a
      href="#join"
      className={`sticky-join${show ? ' is-on' : ''}`}
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
    >
      Join ALSA
    </a>
  );
}
