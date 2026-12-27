// useOverlay — makes a modal-style layer behave like one for keyboard and screen-reader users:
//   • moves focus into the layer when it opens, and puts it back where it was when it closes
//   • keeps Tab and Shift+Tab inside the layer
//   • closes on Escape
//   • stops the page behind from scrolling
// `ref` must point at the layer's root element. `onClose` may change on every render.
import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function useOverlay(open, onClose, ref) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const list = () => {
      const node = ref.current;
      return node
        ? [...node.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement)
        : [];
    };

    // Wait a frame so the layer (and anything it animates in) is mounted before focusing.
    const raf = requestAnimationFrame(() => {
      const first = list()[0];
      if (first) first.focus();
      else if (ref.current) {
        ref.current.setAttribute('tabindex', '-1');
        ref.current.focus();
      }
    });

    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = list();
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) previous.focus();
    };
  }, [open, ref]);
}
