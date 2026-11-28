// Modal — success overlay shown after a membership form submission.
// Displays the member's email and a payment note (paid vs free).
// Clicking the backdrop or the button closes it.
import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import lionFace from '../Logos/logo lion face.png?w=200';
import useOverlay from '../hooks/useOverlay';
import { ArrowRightIcon } from './icons';

export default function Modal({ open, email, payNote, onClose }) {
  // Focus moves into the dialog, stays inside it, Escape closes it, and focus returns afterwards.
  const overlayRef = useRef(null);
  useOverlay(open, onClose, overlayRef);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={overlayRef}
          className="overlay open"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-title"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.16 } }}
            transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
            onClick={e => e.stopPropagation()}
          >
            <motion.span
              className="modal-icon"
              animate={{ rotate: [0, -10, 10, -10, 0], scale: [1, 1.15, 1] }}
              transition={{ duration: 0.9, delay: 0.15, ease: 'easeInOut' }}
            >
              <img src={lionFace} alt="ALSA" />
            </motion.span>
            <h3 id="welcome-title">Welcome to ALSA!</h3>
            <p>
              You're officially one of us. A confirmation is on its way to{' '}
              <strong style={{ color: 'var(--maroon)' }}>{email}</strong>.
              <br /><br />
              {payNote}
            </p>
            <motion.button
              className="modal-close"
              autoFocus
              onClick={onClose}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
            >
              Awesome, let's go! <ArrowRightIcon />
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
