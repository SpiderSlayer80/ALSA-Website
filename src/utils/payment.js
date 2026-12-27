// Taking the membership payment without ever charging twice.
//
// Every payment that is started is remembered on this device until the member list has the sign-up (or for a
// day). Pressing Pay again, even in a new tab or with a corrected email, asks Stripe about that payment first
// and reuses it, instead of starting a new one.
import { deviceStorage } from './submit';

export const ATTEMPT_KEY = 'alsaPayment';
const ATTEMPT_HOURS = 24;

const NOT_STARTED = 'The payment didn\'t start and nothing was charged. Try again in a minute.';
const unsureMessage = supportEmail => `We couldn't tell whether the payment went through. Check your connection and press Pay again here: we look up this payment first, so it will not charge you twice. If you keep seeing this, email ${supportEmail}, and please don't pay on another phone or computer in the meantime.`;

const tidy = text => String(text || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
// A client secret looks like "pi_123_secret_456"; the part before "_secret" is the payment's id.
const paymentIdOf = clientSecret => clientSecret.split('_secret')[0];

// ── Payments started on this device: [{ email, name, clientSecret, at }] ──
// `email` is the one the payment was started with, which Stripe also holds. `name` is the member's name.
function readAttempts(storage, now = Date.now()) {
  try {
    const list = JSON.parse(storage.getItem(ATTEMPT_KEY) || '[]');
    return Array.isArray(list) ? list.filter(a => a?.clientSecret && now - a.at < ATTEMPT_HOURS * 3600000) : [];
  } catch { return []; }
}
function writeAttempts(storage, list) {
  try {
    if (list.length) storage.setItem(ATTEMPT_KEY, JSON.stringify(list));
    else storage.removeItem(ATTEMPT_KEY);
  } catch { /* storage blocked */ }
}
function remember(storage, attempt) {
  const others = readAttempts(storage).filter(a => a.clientSecret !== attempt.clientSecret);
  writeAttempts(storage, [...others, { ...attempt, at: Date.now() }]);
}
// The same email or the same member name means the same purchase, so a typo in one of them is fine.
function samePurchase(storage, email, name) {
  return readAttempts(storage).filter(a => tidy(a.email) === tidy(email) || (tidy(name) && tidy(a.name) === tidy(name)));
}

// Call once the member list has the sign-up: the next payment is then a new purchase.
export function forgetPayment(paymentIntentId, storage = deviceStorage()) {
  writeAttempts(storage, readAttempts(storage).filter(a => paymentIdOf(a.clientSecret) !== paymentIntentId));
}

// `name` is the name on the card, `memberName` the person joining.
// onStart(paymentIntentId, paidEmail) runs just before the card is charged.
// Resolves to { paymentIntentId, paidEmail }  the money has moved; paidEmail is the email Stripe has for it
//          or { error, unsure: true }         nobody can tell yet
//          or { error }                       nothing was charged
export async function takePayment({
  stripe, card, email, name, memberName, supportEmail, onStart = () => {}, fetchImpl = fetch, storage = deviceStorage(),
}) {
  const unsure = { error: unsureMessage(supportEmail), unsure: true };
  let attempt = null;

  try {
    for (const earlier of samePurchase(storage, email, memberName)) {
      const { paymentIntent, error } = await stripe.retrievePaymentIntent(earlier.clientSecret);
      if (paymentIntent?.status === 'succeeded') return { paymentIntentId: paymentIntent.id, paidEmail: earlier.email };
      if (error?.code === 'resource_missing' || paymentIntent?.status === 'canceled') {
        forgetPayment(paymentIdOf(earlier.clientSecret), storage);
      } else if (!paymentIntent || paymentIntent.status === 'processing') {
        return unsure;
      } else if (paymentIntent.status === 'requires_payment_method' && tidy(earlier.email) !== tidy(email)) {
        // Not charged, and the email has been corrected since: start afresh, so the receipt goes to the right address.
        forgetPayment(paymentIdOf(earlier.clientSecret), storage);
      } else {
        attempt = attempt || earlier;
      }
    }
  } catch {
    return unsure;
  }

  if (!attempt) {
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
      // If another tab started this same purchase in the meantime, share its payment: Stripe charges it only once.
      attempt = samePurchase(storage, email, memberName)[0] || { email, clientSecret: body.clientSecret };
    } catch {
      return { error: NOT_STARTED };
    }
  }

  const { clientSecret, email: paidEmail } = attempt;
  remember(storage, { email: paidEmail, name: memberName, clientSecret });
  onStart(paymentIdOf(clientSecret), paidEmail);

  try {
    // This is what charges the card. The card number element brings expiry and CVC with it.
    const { paymentIntent, error } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: { card, billing_details: { name, email } },
    });
    const intent = paymentIntent || error.payment_intent;
    // Only a confirmed charge counts. (3-D Secure is handled inside confirmCardPayment.)
    if (intent?.status === 'succeeded') return { paymentIntentId: intent.id, paidEmail };
    // Only a declined card or a mistake in the card fields is a certain "not charged".
    const isDecline = error?.type === 'card_error' || error?.type === 'validation_error';
    if (isDecline && intent?.status !== 'processing') return { error: error.message };
    return unsure;
  } catch {
    return unsure;
  }
}
