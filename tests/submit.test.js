// The browser side of sending a form and taking a payment, with the network and Stripe replaced by stand-ins.
import { describe, it, expect, vi } from 'vitest';
import { postToScript, keepPending, resendPending, PENDING_KEY } from '../src/utils/submit.js';
import { takePayment } from '../src/utils/payment.js';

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
  const intent = () => vi.fn().mockResolvedValue(reply({ clientSecret: 'cs_1' }));

  it('charges once and returns the payment id', async () => {
    const stripe = { confirmCardPayment: vi.fn().mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } }) };
    expect(await takePayment(args({ stripe, fetchImpl: intent(), storage: memory() }))).toEqual({ paymentIntentId: 'pi_1' });
  });

  it('after a lost connection, finds the earlier charge instead of charging again', async () => {
    const storage = memory();
    const fetchImpl = intent();
    const stripe = {
      confirmCardPayment: vi.fn().mockResolvedValue({ error: { type: 'api_connection_error', message: 'x' } }),
      retrievePaymentIntent: vi.fn().mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } }),
    };
    expect((await takePayment(args({ stripe, fetchImpl, storage }))).error).toMatch(/will not charge you twice/);
    expect(await takePayment(args({ stripe, fetchImpl, storage }))).toEqual({ paymentIntentId: 'pi_1' });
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
    expect(await takePayment(args({ stripe, fetchImpl, storage }))).toEqual({ paymentIntentId: 'pi_1' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('says nothing was charged when the payment never started', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    expect((await takePayment(args({ stripe: {}, fetchImpl, storage: memory() }))).error).toMatch(/nothing was charged/);
  });
});
