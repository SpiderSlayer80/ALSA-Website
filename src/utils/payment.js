// Taking the $10 payment without ever charging twice.
//
// The PaymentIntent is remembered in sessionStorage until it succeeds. A retry (after a dropped connection,
// a decline or a refresh) asks Stripe about that same payment first and reuses it, instead of starting a new one.

export const ATTEMPT_KEY = 'alsaPayment';

const NOT_STARTED = 'The payment didn\'t start and nothing was charged. Try again in a minute.';
const UNSURE = 'We couldn\'t tell whether the payment went through. Check your connection and press Pay again here: it will not charge you twice. Please don\'t start over in a new window before checking your email for a Stripe receipt.';

function read(storage, email) {
  try {
    const saved = JSON.parse(storage.getItem(ATTEMPT_KEY) || 'null');
    return saved && saved.email === email ? saved.clientSecret : null;
  } catch { return null; }
}
function write(storage, email, clientSecret) {
  try { storage.setItem(ATTEMPT_KEY, JSON.stringify({ email, clientSecret })); } catch { /* storage blocked */ }
}
function forget(storage) {
  try { storage.removeItem(ATTEMPT_KEY); } catch { /* ignore */ }
}

// Resolves to { paymentIntentId } when the money has moved, or { error } with a message for the person.
export async function takePayment({ stripe, card, email, name, supportEmail, fetchImpl = fetch, storage = window.sessionStorage }) {
  const done = intent => { forget(storage); return { paymentIntentId: intent.id }; };
  let clientSecret = read(storage, email);

  try {
    if (clientSecret) {
      const { paymentIntent, error } = await stripe.retrievePaymentIntent(clientSecret);
      if (paymentIntent?.status === 'succeeded') return done(paymentIntent);
      if (error?.type === 'api_connection_error') return { error: UNSURE };
      if (error || paymentIntent?.status === 'canceled') clientSecret = null;
    }
  } catch {
    return { error: UNSURE };
  }

  if (!clientSecret) {
    try {
      const res = await fetchImpl('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      // Never render a raw response body: only the server's own friendly message.
      let body = null;
      try { body = await res.json(); } catch { /* not JSON */ }
      if (!res.ok || !body?.clientSecret) return { error: body?.error || NOT_STARTED };
      clientSecret = body.clientSecret;
    } catch {
      return { error: NOT_STARTED };
    }
    write(storage, email, clientSecret);
  }

  try {
    // This is what charges the card. The card number element brings expiry and CVC with it.
    const { paymentIntent, error } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: { card, billing_details: { name, email } },
    });
    if (error) {
      if (error.payment_intent?.status === 'succeeded') return done(error.payment_intent);
      return { error: error.type === 'api_connection_error' ? UNSURE : error.message };
    }
    // Only a confirmed charge counts. (3-D Secure is handled inside confirmCardPayment.)
    if (paymentIntent.status !== 'succeeded') {
      return { error: `We could not confirm your payment yet. If your card was charged, email ${supportEmail} with the reference ${paymentIntent.id}.` };
    }
    return done(paymentIntent);
  } catch {
    return { error: UNSURE };
  }
}
