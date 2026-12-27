// A sheet over the page: up from the bottom on a phone, in the middle on a laptop. It closes with the cross, with
// Escape, and by pressing next to it. The keyboard stays inside while it is open and goes back where it was after.
import { useEffect, useId, useRef } from 'react';
import { motion } from '../utils/motion';

const CLOSING = 170; // how long it takes to fade out, in milliseconds

export default function Sheet({ open, onClose, title, titleHidden = false, children }) {
  const sheet = useRef(null);
  const heading = useRef(null);
  const closing = useRef(0);
  const pressed = useRef(false); // did this press start outside the sheet?
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const dialog = sheet.current;
    clearTimeout(closing.current);
    if (!dialog.open) dialog.showModal();
    dialog.dataset.open = '';
    dialog.scrollTop = 0;
    document.documentElement.classList.add('locked');
    heading.current.focus();
    return () => {
      delete dialog.dataset.open;
      closing.current = setTimeout(() => {
        dialog.close();
        if (!document.querySelector('.sheet[open]')) document.documentElement.classList.remove('locked');
      }, motion.on ? CLOSING : 0);
    };
  }, [open]);

  return (
    <dialog
      className="sheet"
      ref={sheet}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClose={() => { if (open) onClose(); }}
      onPointerDown={event => { pressed.current = event.target === sheet.current; }}
      onClick={event => { if (pressed.current && event.target === sheet.current) onClose(); }}
    >
      <div className="sheet-in">
        <button className="shut" type="button" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4L13.4 12l6.4 6.4-1.4 1.4L12 13.4l-6.4 6.4-1.4-1.4L10.6 12 4.2 5.6z" />
          </svg>
        </button>
        <h2 id={titleId} ref={heading} tabIndex={-1} hidden={titleHidden}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
