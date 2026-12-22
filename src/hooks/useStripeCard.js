// useStripeCard — the three Stripe card fields (number, expiry, CVC) for the Join form.
//
// Stripe.js loads from a <script> tag in index.html, so we poll in case it has not finished
// loading when the form first renders. The hook creates the elements, mounts each into the div the form
// gives to setNumberRef / setExpiryRef / setCvcRef, and reports errors and completeness.
// Once the card number element is mounted, expiry and CVC are linked to it, so confirmCardPayment only
// needs `cardElRefs.current.number`.
import { useEffect, useRef, useState } from 'react';
import { SITE } from '../data/site';
import { friendlyCardError } from '../utils/joinForm';

const KEYS = ['number', 'expiry', 'cvc'];

// matches the site's body font, ink and placeholder colours
const CARD_STYLE = {
  base: {
    fontFamily: 'Figtree, system-ui, sans-serif',
    fontSize: '16px',
    fontWeight: '500',
    color: '#0a1230',
    iconColor: '#0d2660',
    '::placeholder': { color: '#5d6784' },
  },
  invalid: { color: '#b3261e', iconColor: '#b3261e' },
};

export default function useStripeCard() {
  const [cardError, setCardErrorRaw] = useState('');
  const [cardDone, setCardDone] = useState({ cardNumber: false, cardExpiry: false, cardCvc: false });
  const stripeRef = useRef(null);
  const cardElRefs = useRef({ number: null, expiry: null, cvc: null }); // the Stripe elements
  const mountedRefs = useRef({ number: false, expiry: false, cvc: false });
  const divRefs = useRef({ number: null, expiry: null, cvc: null });    // the divs they mount into

  // Shows a message under the card fields; our own technical failures are made friendlier.
  const [setCardError] = useState(() => msg => setCardErrorRaw(msg ? friendlyCardError(msg, SITE.email) : ''));

  // Stable callback refs: they must NOT be recreated each render, or React would call them with
  // (null) then (newNode) every render, unmounting the Stripe iframe and losing every keystroke.
  const [mountRefs] = useState(() => {
    const make = key => node => {
      divRefs.current[key] = node;
      if (!node) {
        if (mountedRefs.current[key] && cardElRefs.current[key]) {
          try { cardElRefs.current[key].unmount(); } catch { /* already gone */ }
          mountedRefs.current[key] = false;
          // start empty next time, so the Pay button never stays on for blank fields
          cardElRefs.current[key].clear?.();
          setCardDone(d => ({ ...d, [`card${key[0].toUpperCase()}${key.slice(1)}`]: false }));
        }
        return;
      }
      if (cardElRefs.current[key] && !mountedRefs.current[key]) {
        try {
          cardElRefs.current[key].mount(node);
          mountedRefs.current[key] = true;
        } catch (err) {
          setCardError(`Card mount failed: ${err.message}`);
        }
      }
    };
    return { number: make('number'), expiry: make('expiry'), cvc: make('cvc') };
  });

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const init = () => {
      if (cancelled) return;
      if (typeof window.Stripe !== 'function') {
        // warn after 5 seconds, but keep waiting for a slow connection (2 minutes)
        if (attempts === 50) setCardError('Stripe failed to load. Check your internet connection or ad blocker.');
        if (attempts++ < 1200) setTimeout(init, 100);
        return;
      }
      if (attempts > 50) setCardError('');
      try {
        if (!SITE.stripeKey || SITE.stripeKey.includes('YOUR_KEY')) {
          setCardError('Stripe publishable key is not configured.');
          return;
        }
        stripeRef.current = window.Stripe(SITE.stripeKey);
        const elements = stripeRef.current.elements({
          fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Figtree:wght@500' }],
        });
        cardElRefs.current.number = elements.create('cardNumber', { style: CARD_STYLE, showIcon: true });
        cardElRefs.current.expiry = elements.create('cardExpiry', { style: CARD_STYLE });
        cardElRefs.current.cvc = elements.create('cardCvc', { style: CARD_STYLE });
        // Surface validation errors from any of the three fields, and clear them when the field becomes
        // valid, otherwise an "incomplete" error shown mid-typing persists after the number is complete.
        const onChange = e => {
          setCardError(e.error ? e.error.message : '');
          setCardDone(d => ({ ...d, [e.elementType]: !!e.complete }));
        };
        KEYS.forEach(key => cardElRefs.current[key].on('change', onChange));

        // Mount any divs that already exist (rare: only if Stripe was slow to load)
        for (const key of KEYS) {
          if (divRefs.current[key] && !mountedRefs.current[key]) {
            try {
              cardElRefs.current[key].mount(divRefs.current[key]);
              mountedRefs.current[key] = true;
            } catch { /* the callback ref mounts it when the div appears */ }
          }
        }
      } catch (err) {
        setCardError(`Stripe init failed: ${err.message}`);
      }
    };
    init();
    return () => { cancelled = true; };
  }, [setCardError]);

  return {
    stripeRef,
    cardElRefs,
    setNumberRef: mountRefs.number,
    setExpiryRef: mountRefs.expiry,
    setCvcRef: mountRefs.cvc,
    cardError,
    setCardError,
    cardComplete: cardDone.cardNumber && cardDone.cardExpiry && cardDone.cardCvc,
  };
}
