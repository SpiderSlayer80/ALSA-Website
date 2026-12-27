// The bar at the top and, on phones, the menu behind its button. The links are NAV_LINKS in src/data/site.js.
import { useEffect, useRef, useState } from 'react';
import { NAV_LINKS } from '../data/site';
import { useSheets } from '../context/SheetContext';
import useBehaviour from '../hooks/useBehaviour';
import start from '../behaviours/bar';
import lion from '../art/lion.svg';
import NextTicket from './NextTicket';

export default function Nav() {
  const { openJoin } = useSheets();
  const [open, setOpen] = useState(false);
  const bar = useBehaviour(start);
  const button = useRef(null);
  const menu = useRef(null);
  const going = useRef(''); // the section whose link was just pressed

  // While the menu is open the page behind it is out of reach, and Tab goes round between the button and the links.
  useEffect(() => {
    if (!open) return undefined;
    const stop = new AbortController();
    const behind = [...document.querySelectorAll('.skip, main, .end')];
    behind.forEach(node => { node.inert = true; });
    document.documentElement.classList.add('menu-open');
    menu.current.querySelector('a').focus();

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current.focus();
      }
      if (event.key !== 'Tab') return;
      event.preventDefault();
      const stops = [button.current, ...menu.current.querySelectorAll('a, button')];
      const next = stops.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
      stops[(next + stops.length) % stops.length].focus();
    }, { signal: stop.signal });

    // a wider window shows the links in the bar instead
    window.matchMedia('(min-width: 900px)').addEventListener('change', event => {
      if (event.matches) setOpen(false);
    }, { signal: stop.signal });

    return () => {
      stop.abort();
      behind.forEach(node => { node.inert = false; });
      document.documentElement.classList.remove('menu-open');
      // After a link, the keyboard and the screen reader carry on from that section. The browser moves the focus there
      // itself, straight after this, as long as the section can have it.
      const section = going.current && document.querySelector(going.current);
      going.current = '';
      if (section) section.tabIndex = -1;
    };
  }, [open]);

  const follow = event => {
    going.current = event.currentTarget.hash;
    setOpen(false);
  };
  const join = () => {
    setOpen(false);
    button.current.focus(); // where the keyboard comes back to when the form closes
    openJoin();
  };

  return (
    <>
      <header className="topbar" ref={bar}>
        <a className="logo" href="#home" aria-label="ALSA, back to the top">
          <img src={lion} alt="" width="44" height="44" />
          <span translate="no">ALSA</span>
        </a>
        <nav className="links" aria-label="Main">
          {NAV_LINKS.map(({ label, href }) => <a key={href} href={href}>{label}</a>)}
        </nav>
        <button className="btn" type="button" onClick={() => openJoin()}>Join ALSA</button>
        <button
          className="burger"
          type="button"
          ref={button}
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </header>
      <div className="menu-panel" id="menu" ref={menu} role="dialog" aria-modal="true" aria-label="Menu" data-open={open || undefined}>
        <nav aria-label="Main">
          {NAV_LINKS.map(({ label, href }) => <a key={href} href={href} onClick={follow}>{label}</a>)}
        </nav>
        <div className="act">
          <button className="btn" type="button" onClick={join}>Join ALSA</button>
          <NextTicket onClick={follow} />
        </div>
      </div>
    </>
  );
}
