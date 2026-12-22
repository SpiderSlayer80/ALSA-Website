// The browser side of sending a form and taking a payment, with the network and Stripe replaced by stand-ins.
import { describe, it, expect, vi } from 'vitest';
import { postToScript, keepPending, clearPending, resendPending, PENDING_KEY } from '../src/utils/submit.js';
import { takePayment, forgetPayment, ATTEMPT_KEY } from '../src/utils/payment.js';
import { completeSignup, submissionFor } from '../src/utils/joinForm.js';

const reply = body => ({ ok: true, json: async () => body });
const wait = async () => {};
const memory = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
};

describe('postToScript', () => {
  it('only says saved when the script says so, and sends a request the browser can read', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reply({ ok: true }));
    expect(await postToScript('u', { a: 1 }, { fetchImpl })).toEqual({ status: 'saved' });
    expect(fetchImpl.mock.calls[0][1]).not.toHaveProperty('mode');
    expect(fetchImpl.mock.calls[0][1].headers['Content-Type']).toMatch(/^text\/plain/);
  });
  it('reports a refusal without trying again', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reply({ ok: false, error: 'No.' }));
    expect(await postToScript('u', {}, { fetchImpl, wait })).toEqual({ status: 'refused', error: 'No.' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
  it('tries again when the script is busy', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(reply({ ok: false, retry: true })).mockResolvedValue(reply({ ok: true }));
    expect((await postToScript('u', {}, { fetchImpl, wait })).status).toBe('saved');
  });
  it('retries a lost connection only when a repeat is safe', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    expect((await postToScript('u', {}, { fetchImpl, wait })).status).toBe('unknown');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await postToScript('u', {}, { fetchImpl, wait, retryNetwork: true });
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });
});

describe('a sign-up that did not get through', () => {
  it('is sent again on the next visit, and dropped once it arrives', async () => {
    const storage = memory();
    keepPending({ email: 'a@b.co' }, storage);
    const offline = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await resendPending('u', { storage, fetchImpl: offline, wait })).toBe(false);
    expect(storage.getItem(PENDING_KEY)).toBeTruthy();
    expect(await resendPending('u', { storage, fetchImpl: vi.fn().mockResolvedValue(reply({ ok: true })), wait })).toBe(true);
    expect(storage.getItem(PENDING_KEY)).toBeNull();
  });
  it('is forgotten after a week', async () => {
    const storage = memory();
    keepPending({}, storage, 0);
    const fetchImpl = vi.fn();
    await resendPending('u', { storage, fetchImpl, now: 8 * 86400000 });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(storage.getItem(PENDING_KEY)).toBeNull();
  });
});

describe('takePayment', () => {
  const args = over => ({ card: {}, email: 'a@b.co', name: 'A', supportEmail: 's@b.co', ...over });
  const intent = () => vi.fn().mockResolvedValue(reply({ clientSecret: 'pi_1_secret_x' }));

  it('charges once and returns the payment id', async () => {
    const stripe = { confirmCardPayment: vi.fn().mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } }) };
    expect(await takePayment(args({ stripe, fetchImpl: intent(), storage: memory() }))).toEqual({ paymentIntentId: 'pi_1', paidEmail: 'a@b.co' });
  });

  it('after a lost connection, finds the earlier charge instead of charging again', async () => {
    const storage = memory();
    const fetchImpl = intent();
    const stripe = {
      confirmCardPayment: vi.fn().mockResolvedValue({ error: { type: 'api_connection_error', message: 'x' } }),
      retrievePaymentIntent: vi.fn().mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } }),
    };
    expect((await takePayment(args({ stripe, fetchImpl, storage }))).error).toMatch(/will not charge you twice/);
    expect(await takePayment(args({ stripe, fetchImpl, storage }))).toEqual({ paymentIntentId: 'pi_1', paidEmail: 'a@b.co' });
    expect(stripe.confirmCardPayment).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('reuses the same payment after a declined card', async () => {
    const storage = memory();
    const fetchImpl = intent();
    const stripe = {
      confirmCardPayment: vi.fn().mockResolvedValueOnce({ error: { type: 'card_error', message: 'Declined.' } })
        .mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } }),
      retrievePaymentIntent: vi.fn().mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'requires_payment_method' } }),
    };
    expect(await takePayment(args({ stripe, fetchImpl, storage }))).toEqual({ error: 'Declined.' });
    expect(await takePayment(args({ stripe, fetchImpl, storage }))).toEqual({ paymentIntentId: 'pi_1', paidEmail: 'a@b.co' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('says nothing was charged when the payment never started', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    expect((await takePayment(args({ stripe: {}, fetchImpl, storage: memory() }))).error).toMatch(/nothing was charged/);
  });
});

describe('several sign-ups waiting on one device', () => {
  const waiting = storage => JSON.parse(storage.getItem(PENDING_KEY) || '[]').map(e => e.payload);
  const ok = () => vi.fn().mockResolvedValue(reply({ ok: true }));
  const refuse = () => vi.fn().mockResolvedValue(reply({ ok: false, error: 'No.' }));
  const paid = { submissionId: 's1', stripePaymentIntentId: 'pi_1' };

  it('keeps each person, and replaces only the same sign-up or the same payment', () => {
    const storage = memory();
    keepPending({ ...paid, unconfirmed: true }, storage);
    keepPending({ submissionId: 's2' }, storage);
    keepPending({ submissionId: 's3' }, storage);
    keepPending({ submissionId: 's4', stripePaymentIntentId: 'pi_1' }, storage);
    expect(waiting(storage).map(p => p.submissionId)).toEqual(['s2', 's3', 's4']);
    clearPending('s3', storage);
    expect(waiting(storage).map(p => p.submissionId)).toEqual(['s2', 's4']);
  });
  it('still sends a sign-up saved by the earlier version of the site', async () => {
    const storage = memory();
    storage.setItem(PENDING_KEY, JSON.stringify({ payload: paid, savedAt: Date.now() }));
    const fetchImpl = ok();
    expect(await resendPending('u', { storage, fetchImpl, wait })).toBe(true);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual(paid);
    expect(storage.getItem(PENDING_KEY)).toBeNull();
  });
  it('sends every one, and removes only those that got through', async () => {
    const storage = memory();
    keepPending(paid, storage);
    keepPending({ submissionId: 's2' }, storage);
    const fetchImpl = vi.fn(async (url, { body }) => reply(JSON.parse(body).submissionId === 's2' ? { ok: true } : { ok: false, retry: true }));
    expect(await resendPending('u', { storage, fetchImpl, wait })).toBe(true);
    expect(waiting(storage)).toEqual([paid]);
  });
  it('does not lose a sign-up added while an earlier one is being sent', async () => {
    const storage = memory();
    keepPending(paid, storage);
    const fetchImpl = vi.fn(async () => { keepPending({ submissionId: 's2' }, storage); return reply({ ok: true }); });
    await resendPending('u', { storage, fetchImpl, wait });
    expect(waiting(storage)).toEqual([{ submissionId: 's2' }]);
  });
  it('keeps a refused paid sign-up for three visits', async () => {
    const storage = memory();
    keepPending(paid, storage);
    for (const left of [1, 1, 0]) {
      expect(await resendPending('u', { storage, fetchImpl: refuse(), wait })).toBe(false);
      expect(waiting(storage)).toHaveLength(left);
    }
  });
  it('drops an unconfirmed or free sign-up that is refused', async () => {
    const storage = memory();
    keepPending({ ...paid, unconfirmed: true }, storage);
    keepPending({ submissionId: 's2' }, storage);
    await resendPending('u', { storage, fetchImpl: refuse(), wait });
    expect(storage.getItem(PENDING_KEY)).toBeNull();
  });
  it('keeps the paid copy when another tab confirms the payment during a refusal', async () => {
    const storage = memory();
    keepPending({ ...paid, unconfirmed: true }, storage);
    const fetchImpl = vi.fn(async () => { keepPending(paid, storage); return reply({ ok: false, error: 'Not paid.' }); });
    await resendPending('u', { storage, fetchImpl, wait });
    expect(waiting(storage)).toEqual([paid]);
  });
});

// A tiny Stripe, API and Apps Script. `mode` sets what happens to the next card confirmation.
function world() {
  const w = { intents: {}, charges: 0, mode: 'ok', script: { ok: true }, sent: [], storage: memory(), created: 0 };
  const find = secret => w.intents[secret.split('_secret')[0]];
  const charge = intent => { if (intent.status !== 'succeeded') { intent.status = 'succeeded'; w.charges++; } };
  w.stripe = {
    retrievePaymentIntent: vi.fn(async secret => (find(secret) ? { paymentIntent: { ...find(secret) } } : { error: { type: 'invalid_request_error', code: 'resource_missing' } })),
    confirmCardPayment: vi.fn(async secret => {
      const intent = find(secret);
      w.onConfirm?.();
      if (w.mode === 'declined') { intent.status = 'requires_payment_method'; return { error: { type: 'card_error', message: 'Declined.', payment_intent: { ...intent } } }; }
      if (w.mode === 'processing') { intent.status = 'processing'; return { paymentIntent: { ...intent } }; }
      charge(intent);
      if (w.mode === 'dropped') return { error: { type: 'api_connection_error', message: 'x' } };
      return { paymentIntent: { ...intent } };
    }),
  };
  w.fetchImpl = vi.fn(async (url, { body }) => {
    if (url === '/api/create-payment-intent') {
      const id = `pi_${++w.created}`;
      w.intents[id] = { id, status: 'requires_payment_method' };
      return reply({ clientSecret: `${id}_secret_x` });
    }
    w.sent.push(JSON.parse(body));
    if (w.script === 'offline') throw new Error('offline');
    return reply(w.script);
  });
  const person = { firstName: 'Amara', lastName: 'Silva', email: 'amara@b.co', submissionId: 's1' };
  w.pay = (over = {}) => completeSignup({ ...person, ...over }, {
    url: 'script', storage: w.storage, fetchImpl: w.fetchImpl, wait,
    payment: { stripe: w.stripe, card: {}, name: 'A Silva', supportEmail: 's@b.co' },
  });
  w.social = (over = {}) => completeSignup({ ...person, ...over }, { url: 'script', storage: w.storage, fetchImpl: w.fetchImpl, wait });
  w.pending = () => JSON.parse(w.storage.getItem(PENDING_KEY) || '[]').map(e => e.payload);
  return w;
}

describe('never charged twice', () => {
  it.each([
    ['the email is corrected', { email: 'amara.silva@b.co' }],
    ['the email changes its capitals', { email: ' Amara@B.co' }],
    ['the name is corrected', { firstName: 'Amarah' }],
    ['the form is filled in again in a new tab', { submissionId: 's2' }],
  ])('after a dropped connection, when %s', async (_, change) => {
    const w = world();
    w.mode = 'dropped';
    expect((await w.pay()).paymentError).toMatch(/will not charge you twice/);
    w.mode = 'ok';
    expect((await w.pay(change)).status).toBe('saved');
    expect(w.charges).toBe(1);
    expect(w.created).toBe(1);
  });

  it('tells the script which email paid, only when it really differs', async () => {
    const w = world();
    w.mode = 'dropped';
    await w.pay();
    await w.pay({ email: 'AMARA@b.co' });
    expect(w.sent[0]).not.toHaveProperty('paidEmail');
    const x = world();
    x.mode = 'dropped';
    await x.pay();
    await x.pay({ email: 'new@b.co' });
    expect(x.sent[0]).toMatchObject({ email: 'new@b.co', paidEmail: 'amara@b.co', stripePaymentIntentId: 'pi_1' });
  });

  it.each([
    ['an api_error', { error: { type: 'api_error' } }],
    ['a rate limit', { error: { type: 'rate_limit_error' } }],
    ['a payment still processing', { paymentIntent: { id: 'pi_1', status: 'processing' } }],
  ])('stops when Stripe answers with %s', async (_, answer) => {
    const w = world();
    w.mode = 'dropped';
    await w.pay();
    w.stripe.retrievePaymentIntent.mockResolvedValueOnce(answer);
    expect((await w.pay()).paymentError).toMatch(/couldn't tell/);
    expect(w.created).toBe(1);
    expect(w.stripe.confirmCardPayment).toHaveBeenCalledOnce();
  });

  it('starts a new payment when the stored one was canceled or no longer exists', async () => {
    const w = world();
    w.mode = 'declined';
    await w.pay();
    w.intents.pi_1.status = 'canceled';
    await w.pay();
    delete w.intents.pi_2;
    w.mode = 'ok';
    expect((await w.pay()).paymentIntentId).toBe('pi_3');
    expect(w.charges).toBe(1);
  });

  it('gives a second person their own payment and keeps the first one\'s', async () => {
    const w = world();
    w.mode = 'dropped';
    await w.pay();
    w.mode = 'ok';
    expect((await w.pay({ firstName: 'Nimal', lastName: 'Perera', email: 'n@b.co', submissionId: 's2' })).paymentIntentId).toBe('pi_2');
    expect((await w.pay()).paymentIntentId).toBe('pi_1');
    expect(w.charges).toBe(2);
  });

  it('shares one payment when two tabs press Pay together', async () => {
    const w = world();
    await Promise.all([w.pay(), w.pay({ submissionId: 's2' })]);
    expect(w.charges).toBe(1);
  });

  it('charges again for a renewal, whether or not the last sign-up was confirmed', async () => {
    const w = world();
    await w.pay();
    expect(w.storage.getItem(ATTEMPT_KEY)).toBeNull();
    w.script = 'offline';
    await w.pay();
    expect(w.charges).toBe(2);
    vi.useFakeTimers({ now: Date.now() + 365 * 86400000 });
    try { await w.pay(); } finally { vi.useRealTimers(); }
    expect(w.charges).toBe(3);
  });

  it('remembers the payment until the member list has the sign-up', async () => {
    const w = world();
    w.script = 'offline';
    await w.pay();
    w.script = { ok: true };
    await w.pay({ submissionId: 's2' });
    expect(w.charges).toBe(1);
    forgetPayment('pi_1', w.storage);
    expect(w.storage.getItem(ATTEMPT_KEY)).toBeNull();
  });

  it('still finds the payment on the same page when storage is blocked', async () => {
    const w = world();
    w.storage = undefined; // there is no window here, so the stand-in is used, as when a browser blocks storage
    w.mode = 'dropped';
    await w.pay();
    w.mode = 'ok';
    expect((await w.pay()).status).toBe('saved');
    expect(w.charges).toBe(1);
  });
});

describe('a paid sign-up is never lost', () => {
  it('is on the device before the card is charged, so closing the tab does not matter', async () => {
    const w = world();
    let atCharge;
    w.onConfirm = () => { atCharge = w.pending(); };
    await w.pay();
    expect(atCharge).toMatchObject([{ email: 'amara@b.co', stripePaymentIntentId: 'pi_1', unconfirmed: true }]);
    expect(w.sent[0]).not.toHaveProperty('unconfirmed');
    expect(w.pending()).toEqual([]);
  });
  it('finds the charge and does not take another when the tab closed right after it', async () => {
    const w = world();
    const never = new Promise(() => {});
    w.stripe.confirmCardPayment.mockImplementationOnce(() => { w.intents.pi_1.status = 'succeeded'; w.charges++; return never; });
    w.pay(); // the tab closes here
    await vi.waitFor(() => expect(w.charges).toBe(1));
    expect(await resendPending('script', { storage: w.storage, fetchImpl: w.fetchImpl, wait })).toBe(true);
    // not sure it worked, the person joins again anyway
    await w.pay({ submissionId: 's2' });
    expect(w.charges).toBe(1);
  });
  it.each(['processing', 'dropped'])('keeps the details when the result is unknown (%s)', async mode => {
    const w = world();
    w.mode = mode;
    await w.pay();
    expect(w.pending()).toMatchObject([{ unconfirmed: true }]);
  });
  it('keeps the details when the script refuses or cannot be reached', async () => {
    for (const script of [{ ok: false, error: 'No.' }, 'offline']) {
      const w = world();
      w.script = script;
      expect((await w.pay()).status).not.toBe('saved');
      expect(w.pending()).toMatchObject([{ stripePaymentIntentId: 'pi_1', paymentStatus: 'Paid' }]);
      expect(w.pending()[0]).not.toHaveProperty('unconfirmed');
      expect(w.storage.getItem(ATTEMPT_KEY)).toBeTruthy();
    }
  });
  it('keeps nothing after a declined card, and Social still works', async () => {
    const w = world();
    w.mode = 'declined';
    expect(await w.pay()).toEqual({ paymentError: 'Declined.' });
    expect(w.pending()).toEqual([]);
    expect((await w.social({ submissionId: 's2' })).status).toBe('saved');
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0]).not.toHaveProperty('stripePaymentIntentId');
    expect(w.charges).toBe(0);
  });
});

describe('submissionFor', () => {
  it('keeps the id for an identical retry and changes it when the answers change', () => {
    const first = submissionFor({ email: 'a@b.co' }, null);
    expect(submissionFor({ email: 'a@b.co' }, first).id).toBe(first.id);
    expect(submissionFor({ email: 'c@b.co' }, first).id).not.toBe(first.id);
    expect(submissionFor({ email: 'a@b.co' }, null).id).not.toBe(first.id);
  });
});
