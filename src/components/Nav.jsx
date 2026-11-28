// Nav — fixed top bar in deep maroon with a gold keyline. On phones it shows a hamburger that
// opens MobileMenu. The link for the section on screen gets a gold underline; on sections with no
// link (join, faq, sponsors...) nothing is lit.
import { useState, useEffect } from 'react';
import { SITE, NAV_LINKS, PAGE_SECTIONS } from '../data/site';
import MobileMenu from './MobileMenu';
import logoLion from '../Logos/logo full lion.png';
import { ArrowRightIcon } from './icons';

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 24);
    handler();
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  // Most sections are lazy-loaded, so they do not exist yet when the nav first mounts. Keep
  // looking for the missing ones for a few seconds and observe each as soon as it appears.
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: '-35% 0px -60% 0px', threshold: 0 }
    );
    const seen = new Set();
    let tries = 0;
    let timer = null;
    const observeNew = () => {
      PAGE_SECTIONS.forEach(id => {
        const el = document.getElementById(id);
        if (el && !seen.has(id)) {
          seen.add(id);
          observer.observe(el);
        }
      });
      if (seen.size < PAGE_SECTIONS.length && tries++ < 40) timer = setTimeout(observeNew, 300);
    };
    observeNew();
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  // Programmatic scroll: works inside iframes where default hash-link navigation can be intercepted.
  const handleNavClick = href => e => {
    const el = document.querySelector(href);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <nav id="nav" className={scrolled ? 'scrolled' : ''}>
        <a href="#home" className="logo" onClick={handleNavClick('#home')}>
          <img src={logoLion} className="logo-mark" alt="" decoding="async" width="54" height="40" />
          <span className="logo-text">{SITE.name}</span>
        </a>

        <ul className="nav-links">
          {NAV_LINKS.map(link => (
            <li key={link.href}>
              <a
                href={link.href}
                className={activeSection === link.href.replace('#', '') ? 'nav-active' : ''}
                onClick={handleNavClick(link.href)}
              >
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <a href="#join" className="nav-cta" onClick={handleNavClick('#join')}>
              Join ALSA <ArrowRightIcon />
            </a>
          </li>
        </ul>

        <button className="hamburger" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <span /><span /><span />
        </button>
      </nav>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
