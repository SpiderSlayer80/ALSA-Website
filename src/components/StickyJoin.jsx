// StickyJoin — a small "Join ALSA" pill that floats at the bottom-right of phone screens once the
// hero has scrolled away, and hides again while the Join section itself is on screen. On desktop
// the nav already carries a "Join Now" button, so this stays hidden there (see global.css).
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
      if (!home || !join) {
        if (tries++ < 40) retry = setTimeout(init, 300);
        return;
      }
      let homeVisible = true;
      let joinVisible = false;
      io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.target === home) homeVisible = e.isIntersecting;
          if (e.target === join) joinVisible = e.isIntersecting;
        });
        setShow(!homeVisible && !joinVisible);
      }, { threshold: 0.05 });
      io.observe(home);
      io.observe(join);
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
