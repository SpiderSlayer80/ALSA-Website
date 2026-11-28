import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NAV_LINKS, SITE } from '../data/site';
import logoFull from '../Logos/logo full lion.png';
import logoText from '../Logos/logo text.png?w=440';
import useOverlay from '../hooks/useOverlay';
import { ArrowRightIcon, CloseIcon } from './icons';

const MENU_LINKS = NAV_LINKS.filter(l => l.href !== '#join');

// Smooth-scroll to the target manually so the nav works inside iframes
// (e.g. Responsively) where hash-link defaults can be intercepted.
function scrollToHash(href) {
  const el = document.querySelector(href);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export default function MobileMenu({ open, onClose }) {
  const overlayRef = useRef(null);
  useOverlay(open, onClose, overlayRef);

  const handleClick = href => e => {
    e.preventDefault();
    onClose();
    setTimeout(() => scrollToHash(href), 260); // wait for the overlay to fade out
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={overlayRef}
          className="mm-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >

          <button className="mm-close" onClick={onClose} aria-label="Close"><CloseIcon size={24} /></button>

          <motion.div
            className="mm-brand"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <img src={logoFull} alt="" className="mm-lion" width="65" height="48" />
            <img src={logoText} alt="ALSA" className="mm-text-logo" />
            <span className="mm-tag">Auckland Lankan Students</span>
          </motion.div>

          <nav className="mm-nav">
            <motion.a
              href="#join"
              className="mm-cta"
              onClick={handleClick('#join')}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.06, duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            >
              <span className="mm-label">Join ALSA</span>
              <span className="mm-arrow"><ArrowRightIcon size={20} /></span>
            </motion.a>

            {MENU_LINKS.map((l, i) => (
              <motion.a
                key={l.href}
                href={l.href}
                onClick={handleClick(l.href)}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.08 + i * 0.03, duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              >
                <span className="mm-label">{l.label}</span>
                <span className="mm-arrow"><ArrowRightIcon size={20} /></span>
              </motion.a>
            ))}
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
