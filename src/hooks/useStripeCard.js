// The three card fields of the sign-up form (number, expiry, CVC). They belong to Stripe and sit in its own frames.
//
// Stripe's script is only fetched once somebody picks a Full membership (`wanted`). It has to come from Stripe's own
// address, which the content security policy in vercel.json allows. mountNumber, mountExpiry and mountCvc go on the
// empty boxes the fields appear in, as `ref`. Expiry and CVC belong to the number, so paying only needs that one.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SITE } from '../data/site';
import { NO_CARD_FORM } from '../utils/joinForm';

const RETRY = 5000; // when Stripe cannot be reached, try again after this many milliseconds

// The fields are in Stripe's frames, so the site's own typeface cannot be used there.
const STYLE = {
  base: {
    fontFamily: 'system-ui, sans-serif',
    fontSize: '17px',
    color: '#13206b',
    iconColor: '#13206b',
    '::placeholder': { color: '#5b638f' },
  },
  invalid: { color: '#a81f18', iconColor: '#a81f18' },
};

let loading = null;
function loadStripe() {
  if (window.Stripe) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/v3/';
    script.onload = resolve;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Stripe’s script did not load'));
    };
    document.head.append(script);
  });
  return loading;
}

export default function useStripeCard(wanted) {
  const [error, setError] = useState('');
  const [done, setDone] = useState({}); // which fields are complete, by Stripe's names for them
  const stripe = useRef(null);
  const fields = useRef({}); // Stripe's fields
  const boxes = useRef({}); // the boxes on the page they go into

  const mount = useCallback(name => {
    if (boxes.current[name]) fields.current[name]?.mount(boxes.current[name]);
  }, []);

  // One steady function per box. A new one on every render would make React take the box away and put it back, and
  // everything typed into it would be lost.
  const [mounts] = useState(() => {
    const box = name => node => {
      boxes.current[name] = node;
      if (node) {
        mount(name);
        return;
      }
      // The step is gone: empty the field, so the Pay button never stays on for a card that is no longer there.
      fields.current[name]?.unmount();
      fields.current[name]?.clear();
      setDone({});
    };
    return { mountNumber: box('cardNumber'), mountExpiry: box('cardExpiry'), mountCvc: box('cardCvc') };
  });

  useEffect(() => {
    if (!wanted || stripe.current) return undefined;
    let timer = 0;
    let stopped = false;

    const prepare = () => {
      if (stopped || stripe.current) return;
      if (!SITE.stripeKey) {
        setError(NO_CARD_FORM);
        return;
      }
      stripe.current = window.Stripe(SITE.stripeKey);
      const elements = stripe.current.elements();
      for (const name of ['cardNumber', 'cardExpiry', 'cardCvc']) {
        const field = elements.create(name, { style: STYLE, ...(name === 'cardNumber' && { showIcon: true }) });
        // says what is wrong while typing, and stops saying it once it is right
        field.on('change', event => {
          setError(event.error?.message ?? '');
          setDone(now => ({ ...now, [event.elementType]: event.complete }));
        });
        fields.current[name] = field;
        mount(name); // when the box was there before Stripe was
      }
      setError('');
    };

    const load = () => loadStripe().then(prepare).catch(problem => {
      if (stopped) return;
      console.error(problem);
      setError(NO_CARD_FORM);
      timer = setTimeout(load, RETRY);
    });
    load();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [wanted, mount]);

  return {
    ...mounts,
    error,
    setError,
    complete: Boolean(done.cardNumber && done.cardExpiry && done.cardCvc),
    get: () => ({ stripe: stripe.current, number: fields.current.cardNumber }),
  };
}
