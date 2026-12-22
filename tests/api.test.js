// api/create-payment-intent.js with Stripe replaced by a stand-in: no network, no real money.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const create = vi.fn();
vi.mock('stripe', () => ({ default: vi.fn(function () { return { paymentIntents: { create } }; }) }));

const { default: handler } = await import('../api/create-payment-intent.js');

// a tiny stand-in for Vercel's req/res
const call = async (req) => {
  const res = { headers: {}, statusCode: 0, body: null,
    setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler(req, res);
  return res;
};

// a browser request from the site itself; each test gets its own visitor address so the rate limit never carries over
let visitor = 0;
const fromSite = (extra = {}) => ({ method: 'POST', headers: { host: 'alsa.example', origin: 'https://alsa.example', 'x-forwarded-for': `10.0.0.${++visitor}` }, ...extra });

describe('POST /api/create-payment-intent', () => {
  beforeEach(() => { process.env.STRIPE_SECRET_KEY = 'a-test-key'; create.mockReset(); create.mockResolvedValue({ client_secret: 'secret_abc' }); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('only accepts POST', async () => {
    const res = await call({ method: 'GET' });
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe('POST');
    expect(create).not.toHaveBeenCalled();
  });

  it('returns a client secret and always charges the fixed NZD $10', async () => {
    const res = await call(fromSite({ body: { email: 'a@b.co', amount: 1, currency: 'usd' } })); // the client cannot pick the price
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ clientSecret: 'secret_abc' });
    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0][0]).toMatchObject({ amount: 1000, currency: 'nzd', receipt_email: 'a@b.co' });
  });

  it('records the email on the payment so the Apps Script can match it to the sign-up', async () => {
    await call(fromSite({ body: { email: ' Test@Example.com ' } }));
    expect(create.mock.calls[0][0].metadata).toMatchObject({ product: 'full-membership', email: 'test@example.com' });
  });

  it('turns away other sites and header-less scripts, and creates nothing', async () => {
    const other = await call({ ...fromSite({ body: {} }), headers: { host: 'alsa.example', origin: 'https://evil.example', 'x-forwarded-for': '9.9.9.9' } });
    const bare = await call({ method: 'POST', headers: { host: 'alsa.example', 'x-forwarded-for': '9.9.9.8' }, body: {} });
    expect([other.statusCode, bare.statusCode]).toEqual([403, 403]);
    expect(create).not.toHaveBeenCalled();
  });

  it('slows one visitor who keeps asking (best effort), without blocking others', async () => {
    const req = () => ({ ...fromSite({ body: {} }), headers: { host: 'alsa.example', origin: 'https://alsa.example', 'x-forwarded-for': '7.7.7.7' } });
    const codes = [];
    for (let i = 0; i < 42; i++) codes.push((await call(req())).statusCode);
    expect(codes.slice(0, 40).every(c => c === 200)).toBe(true);
    expect(codes.slice(40)).toEqual([429, 429]);
    expect((await call(fromSite({ body: {} }))).statusCode).toBe(200);
  });

  it('limits one email more tightly, so people sharing campus Wi-Fi do not block each other', async () => {
    const req = email => ({ ...fromSite({ body: { email } }), headers: { host: 'alsa.example', origin: 'https://alsa.example', 'x-forwarded-for': '6.6.6.6' } });
    const codes = [];
    for (let i = 0; i < 9; i++) codes.push((await call(req('same@example.com'))).statusCode);
    expect(codes.at(-1)).toBe(429);
    expect((await call(req('someone-else@example.com'))).statusCode).toBe(200);
  });

  it('works without a body or with a bad email (no receipt address is attached)', async () => {
    for (const body of [undefined, {}, { email: 'not an email' }, { email: 'a@b.co,c@d.co' }, { email: 42 }]) {
      create.mockClear();
      const res = await call(fromSite({ body }));
      expect(res.statusCode).toBe(200);
      expect(create.mock.calls[0][0]).not.toHaveProperty('receipt_email');
    }
  });

  it('says payments are unavailable (and leaks nothing) when the key is missing', async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const res = await call(fromSite({ body: {} }));
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/STRIPE|key/i);
    expect(create).not.toHaveBeenCalled();
  });

  it('hides Stripe errors from the browser', async () => {
    create.mockRejectedValue(new Error('Invalid API Key provided: sk_live_SECRET'));
    const res = await call(fromSite({ body: { email: 'a@b.co' } }));
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('SECRET');
    expect(res.body.error).toMatch(/could not start the payment/i);
  });
});
