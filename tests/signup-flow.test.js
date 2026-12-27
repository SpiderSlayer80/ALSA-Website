// The whole Full membership sign-up in one piece: the website's real code, a pretend Stripe, and the real
// apps-script.gs in its sandbox. The bugs that cost people money sat between these parts, not inside one of them.
import { describe, it, expect, beforeEach } from 'vitest';
import { EMPTY_FORM, UOA, buildSignupPayload, submissionFor, completeSignup } from '../src/utils/joinForm.js';
import { resendPending, PENDING_KEY } from '../src/utils/submit.js';
import { loadScript, NOW } from './support/script-sandbox.js';

const wait = async () => {};
const memory = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
};

function world() {
  const payments = new Map();
  const net = { script: 'up', confirm: 'ok' };
  let made = 0;
  const lost = { error: { type: 'api_connection_error', message: 'offline' } };
  const forBrowser = pi => ({ id: pi.id, status: pi.status });
  const bySecret = secret => payments.get(secret.split('_secret')[0]);

  const script = loadScript({ STRIPE_SECRET_KEY: 'rk_test_readonly' }, { stripe: id => payments.get(id) || 404 });
  const stripe = {
    async retrievePaymentIntent(secret) { return { paymentIntent: forBrowser(bySecret(secret)) }; },
    async confirmCardPayment(secret, { payment_method: method }) {
      const pi = bySecret(secret);
      if (net.confirm === 'declined') return { error: { type: 'card_error', message: 'Declined.', payment_intent: forBrowser(pi) } };
      if (pi.status === 'succeeded') return { error: { type: 'invalid_request_error', payment_intent: forBrowser(pi) } };
      Object.assign(pi, { status: 'succeeded', amount_received: 1000, latest_charge: { billing_details: method.billing_details } });
      if (net.confirm === 'closed') return new Promise(() => {});   // the tab is closed: nothing runs after this
      return net.confirm === 'reply lost' ? lost : { paymentIntent: forBrowser(pi) };
    },
  };
  async function fetchImpl(url, { body }) {
    const data = JSON.parse(body);
    if (url === '/api/create-payment-intent') {
      const id = `pi_3FlowPayment${++made}`;
      payments.set(id, {
        id, status: 'requires_payment_method', amount_received: 0, currency: 'nzd', created: NOW / 1000,
        metadata: { product: 'full-membership', email: data.email.toLowerCase() },
      });
      return { ok: true, json: async () => ({ clientSecret: `${id}_secret_x` }) };
    }
    if (net.script === 'down') throw new Error('offline');
    const answer = script.post(data);
    if (net.script === 'reply lost') throw new Error('offline');
    return { ok: true, json: async () => answer };
  }

  const storage = memory();
  // one browser tab; `last` is what the Join form remembers between presses of the button
  const tab = () => {
    let last = null;
    return (over = {}, membership = 'full') => {
      const answers = buildSignupPayload({ ...EMPTY_FORM, firstName: 'Asha', lastName: 'Perera', email: 'asha@example.com', university: UOA, atUoA: 'Yes', upi: 'aper123', phone: '0211234567', ...over }, membership);
      last = submissionFor(answers, last);
      const payment = membership === 'full' ? { stripe, card: {}, name: 'A Perera', supportEmail: 'help@example.com' } : null;
      return completeSignup({ ...answers, submissionId: last.id }, { url: 'script', payment, storage, fetchImpl, wait });
    };
  };
  return {
    net, script, storage, tab,
    nextVisit: () => resendPending('script', { storage, fetchImpl, wait }),
    dailyCheck() { script.clock.now += 86400000; script.opts.list = [...payments.values()]; script.sandbox.reconcilePayments(); },
    charges: () => [...payments.values()].filter(p => p.status === 'succeeded').length,
    members: () => (script.sheets['Form responses 1']?.rows.slice(1) || []).map(r => script.sandbox.memberFromRow(r, 0)),
    welcomes: () => script.sent.filter(m => m.subject.startsWith("You're in")).map(m => m.to),
  };
}

describe('joining and paying, from the button to the sheet', () => {
  let w;
  beforeEach(() => { w = world(); });
  const onePaidMember = (email = 'asha@example.com') => {
    expect(w.charges()).toBe(1);
    expect(w.members().map(m => [m.email, m.status])).toEqual([[email, 'Paid']]);
    expect(w.storage.getItem(PENDING_KEY)).toBeNull();
  };

  it('one press: one charge, one Paid row, one welcome email, nothing left on the device', async () => {
    expect((await w.tab()()).status).toBe('saved');
    onePaidMember();
    expect(w.welcomes()).toEqual(['asha@example.com']);
    w.dailyCheck();
    onePaidMember();
  });

  it.each([
    ['in the same tab', {}, true],
    ['with a corrected email', { email: 'asha.p@example.com' }, true],
    ['with capitals in the email', { email: 'Asha@Example.com' }, true],
    ['in a new tab', {}, false],
  ])('Stripe\'s reply is lost, then Pay is pressed again %s', async (_name, changes, sameTab) => {
    const press = w.tab();
    w.net.confirm = 'reply lost';
    expect((await press()).paymentError).toMatch(/will not charge you twice/);
    w.net.confirm = 'ok';
    expect((await (sameTab ? press : w.tab())(changes)).status).toBe('saved');
    onePaidMember((changes.email || 'asha@example.com').toLowerCase());
  });

  it('the tab is closed during payment: the next visit delivers every detail', async () => {
    w.net.confirm = 'closed';
    w.tab()();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(w.members()).toEqual([]);
    expect(await w.nextVisit()).toBe(true);
    onePaidMember();
    expect(w.script.sheets['Form responses 1'].rows[1]).toContain("'0211234567");
  });

  it('the member list is down after paying, and the daily check gets there first', async () => {
    w.net.script = 'down';
    expect((await w.tab()()).status).toBe('unknown');
    w.dailyCheck();
    expect(w.members()[0].status).toBe('Paid (recovered)');
    w.net.script = 'up';
    expect(await w.nextVisit()).toBe(true);
    onePaidMember();
  });

  it('the script saved it but its reply was lost: joining again adds nothing', async () => {
    w.net.script = 'reply lost';
    await w.tab()();
    w.net.script = 'up';
    expect((await w.tab()({ email: 'asha.p@example.com' })).status).toBe('saved');
    onePaidMember('asha.p@example.com');
  });

  it('a second person on the same device does not erase the first one\'s unsent payment', async () => {
    w.net.script = 'down';
    await w.tab()();
    w.net.script = 'up';
    await w.tab()({ firstName: 'Nimal', lastName: 'Silva', email: 'nimal@example.com' });
    await w.tab()({ firstName: 'Ravi', lastName: 'Fernando', email: 'ravi@example.com' }, 'social');
    await w.nextVisit();
    expect(w.charges()).toBe(2);
    expect(w.members().map(m => [m.email, m.status]).sort()).toEqual([
      ['asha@example.com', 'Paid'], ['nimal@example.com', 'Paid'], ['ravi@example.com', 'Free'],
    ]);
  });

  it('a declined card, then a corrected email: the new payment carries the new address', async () => {
    const press = w.tab();
    w.net.confirm = 'declined';
    expect((await press()).paymentError).toBe('Declined.');
    expect(w.storage.getItem(PENDING_KEY)).toBeNull();
    w.net.confirm = 'ok';
    expect((await press({ email: 'asha.p@example.com' })).status).toBe('saved');
    onePaidMember('asha.p@example.com');
  });

  it('a declined card, then Social instead: a free member and no charge', async () => {
    const press = w.tab();
    w.net.confirm = 'declined';
    await press();
    expect((await press({}, 'social')).status).toBe('saved');
    expect(w.charges()).toBe(0);
    expect(w.members().map(m => m.status)).toEqual(['Free']);
  });
});

describe('a payment that is still being confirmed', () => {
  it('stays on the device instead of being refused', () => {
    const post = status => loadScript({ STRIPE_SECRET_KEY: 'k' }, { stripe: { id: 'pi_3FlowPayment1', status } })
      .post({ firstName: 'A', email: 'a@example.com', membership: 'Full Member', stripePaymentIntentId: 'pi_3FlowPayment1', unconfirmed: true });
    expect(post('requires_action')).toMatchObject({ ok: false, retry: true });
    expect(post('processing').retry).toBe(true);
    expect(post('requires_payment_method').retry).toBeUndefined();
  });
});
