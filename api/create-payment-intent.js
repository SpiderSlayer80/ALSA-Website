import Stripe from 'stripe';

// Membership price is fixed server-side — the client can never influence the
// amount charged. Update here (and fullPrice in src/data/site.js, and
// MEMBERSHIP_AMOUNT_CENTS in apps-script.gs, which re-checks it) if the fee changes.
const MEMBERSHIP_AMOUNT_CENTS = 1000; // NZD $10.00
const MEMBERSHIP_CURRENCY = 'nzd';

// No comma or semicolon: Stripe's receipt_email must be a single address.
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

// ── Who may call this ─────────────────────────────────────────────────────────
// A browser always sends an Origin header on a POST. It must be this same site (whatever domain it is served
// from), so pages on other sites and scripts that forget the header are turned away. This is a first fence,
// not a lock: for real abuse protection also add a Vercel Firewall rate-limit rule on
// /api/create-payment-intent (see README, "Protecting the payment API").
function originAllowed(req) {
  const origin = req.headers?.origin;
  if (typeof origin !== 'string') return false;
  let url;
  try { url = new URL(origin); } catch { return false; }
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '').split(',')[0].trim().toLowerCase();
  if (host && url.host.toLowerCase() === host) return true;
  // local development only; never accepted on the real site
  return process.env.VERCEL_ENV !== 'production' && /^(localhost|127\.0\.0\.1)$/.test(url.hostname);
}

// ── Best-effort rate limit ────────────────────────────────────────────────────
// Serverless instances do not share memory, so this only slows a single hot instance. It is a speed bump in
// front of the Vercel Firewall rule, not a replacement for it.
// Two limits, because students on campus Wi-Fi all share one address: a generous one per address, and a tight
// one per address-and-email.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_IP = 40;
const MAX_PER_EMAIL = 8;
const hits = new Map();

function tooMany(key, max, now = Date.now()) {
  const recent = (hits.get(key) || []).filter(t => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) { // keep the map small on a long-lived instance
    for (const [k, v] of hits) if (!v.some(t => now - t < WINDOW_MS)) hits.delete(k);
  }
  return recent.length > max;
}

// Vercel sets these itself, so a visitor cannot choose them.
function clientIp(req) {
  const h = req.headers || {};
  const raw = h['x-vercel-forwarded-for'] || h['x-forwarded-for'] || '';
  return String(raw).split(',')[0].trim() || 'unknown';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!originAllowed(req)) {
    return res.status(403).json({ error: 'Not allowed.' });
  }

  const ip = clientIp(req);
  let email = '';
  // Vercel parses the body when it is read, and throws on broken JSON.
  try { email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254); } catch { /* rejected below */ }
  if (tooMany(ip, MAX_PER_IP) || (email && tooMany(`${ip}|${email}`, MAX_PER_EMAIL))) {
    res.setHeader('Retry-After', '600');
    return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    // Configuration problem — never expose internals to the browser.
    console.error('STRIPE_SECRET_KEY is not set');
    return res.status(500).json({ error: 'Payments are temporarily unavailable. Please try again later.' });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  try {
    const { email } = req.body || {};
    // Only attach a receipt email if it actually looks like one; a malformed
    // address would make Stripe reject the whole intent.
    const receiptEmail =
      typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email.trim())
        ? email.trim()
        : null;

    const paymentIntent = await stripe.paymentIntents.create({
      amount: MEMBERSHIP_AMOUNT_CENTS,
      currency: MEMBERSHIP_CURRENCY,
      automatic_payment_methods: { enabled: true },
      description: 'ALSA Full Membership',
      // The Apps Script reads these back from Stripe to confirm a sign-up is backed by a real payment made for
      // this email. Do not rename them without changing verifyStripePayment() in apps-script.gs.
      metadata: {
        source: 'alsa-website',
        product: 'full-membership',
        ...(receiptEmail ? { email: receiptEmail.toLowerCase() } : {}),
      },
      ...(receiptEmail ? { receipt_email: receiptEmail } : {}),
    });

    res.status(200).json({ clientSecret: paymentIntent.client_secret });
  } catch (err) {
    // Log the real error server-side; the browser only ever sees a generic message.
    console.error('create-payment-intent failed:', err);
    res.status(500).json({ error: 'We could not start the payment. Please try again in a moment.' });
  }
}
