// The real apps-script.gs, run in a Node sandbox with stand-ins for Google's services (Sheets, Mail,
// Properties). Nothing is sent and no sheet is touched; this checks what the script WOULD do with a
// sign-up, a contact message or a blast request, and that it agrees with what the website sends.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { EMPTY_FORM, UOA, buildSignupPayload } from '../src/utils/joinForm.js';
import { readEmailLink } from '../src/utils/emailLink.js';
import { CODE, NOW, MINUTE, loadScript, makeSheet } from './support/script-sandbox.js';

// what Stripe returns for a good membership payment (override a field to make a bad one)
const goodPayment = (over = {}) => ({
  id: 'pi_3TestPayment0001', status: 'succeeded', created: NOW / 1000 - 60, amount: 1000, amount_received: 1000, currency: 'nzd',
  metadata: { product: 'full-membership', email: 'test@example.com' }, ...over,
});

const signup = (over = {}) => ({
  ...buildSignupPayload({ ...EMPTY_FORM, firstName: 'Test', lastName: 'User', email: 'test@example.com', university: UOA, atUoA: 'Yes', upi: 'abcd123', field: 'Bachelor of Commerce', year: 'Year 2', gradYear: '2028' }, 'social'),
  ...over,
});

// a link in an email, and what the website's page (src/emails.js) sends when its button is pressed
const linkIn = (mail, action) => mail.body.match(new RegExp(`https://\\S+#a=${action}\\S+`))[0];
const press = (s, url) => s.post(readEmailLink(new URL(url).hash));

describe('sign-ups', () => {
  let s;
  beforeEach(() => { s = loadScript(); });

  it('writes one row per member, with one cell for every sheet column', () => {
    expect(s.post(signup())).toEqual({ ok: true });
    const row = s.sheets['Form responses 1'].rows.at(-1);
    expect(row).toHaveLength(s.sandbox.SIGNUP_COLUMNS.length);
    expect(row[1]).toBe('Test'); expect(row[3]).toBe('test@example.com');
    expect(row[s.sandbox.SIGNUP_COLUMNS.indexOf('Graduation Year')]).toBe('2028');
  });

  it('creates the sheet with the header row the first time', () => {
    s.post(signup());
    expect(Object.keys(s.sheets)).toEqual(['Form responses 1']);
  });

  it('sets the time itself in New Zealand time and ignores the browser\'s', () => {
    s.post(signup({ timestamp: '1/1/1999' }));
    expect(s.sheets['Form responses 1'].rows.at(-1)[0]).toBe('2026-06-05 15:04:05');
    expect(s.formatCalls[0][1]).toBe('Pacific/Auckland');
  });

  it('defuses spreadsheet formulas in every text cell', () => {
    s.post(signup({ firstName: '=HYPERLINK("http://evil.example","x")', phone: '+64 21 000 0000', lastName: '@SUM(A1)', universityOther: '-2+3' }));
    const row = s.sheets['Form responses 1'].rows.at(-1);
    expect(row[1].startsWith("'=")).toBe(true);
    expect(row[2]).toBe("'@SUM(A1)");
    expect(row[16]).toBe("'+64 21 000 0000");
    expect(row.some(c => typeof c === 'string' && /^[=+\-@]/.test(c))).toBe(false);
  });

  it('caps oversized and non-text values', () => {
    s.post(signup({ firstName: 'x'.repeat(5000), phone: { a: 1 } }));
    const row = s.sheets['Form responses 1'].rows.at(-1);
    expect(row[1]).toHaveLength(100);
    expect(row[16]).toBe('[object Object]'.slice(0, 30));
  });

  it('emails the new member once, from the cleaned address', () => {
    s.post(signup({ email: '  test@example.com ' }));
    expect(s.sent).toHaveLength(1);
    expect(s.sent[0].to).toBe('test@example.com');
    expect(s.sent[0].replyTo).toBe('uoa.alsa2020@gmail.com');
  });

  it.each([
    ['no first name', { firstName: '' }],
    ['no email', { email: '' }],
    ['a bad email', { email: 'nope' }],
    ['a list of emails', { email: 'a@b.co,c@d.co' }],
  ])('rejects %s: no row, no email', (_n, over) => {
    expect(s.post(signup(over)).ok).toBe(false);
    expect(s.sheets['Form responses 1']).toBeUndefined();
    expect(s.sent).toHaveLength(0);
  });

  it('answers politely to junk and never leaks internals', () => {
    const res = JSON.parse(s.sandbox.doPost({ postData: { contents: '{not json' } }).text);
    expect(res).toEqual({ ok: false, error: 'Something went wrong.' });
  });
});

describe('Full memberships are checked with Stripe, not the browser', () => {
  const full = (over = {}) => signup({ membership: 'Full Member', stripePaymentIntentId: 'pi_3TestPayment0001', paymentStatus: 'Paid', ...over });
  const status = s => s.sheets['Form responses 1']?.rows.at(-1)?.[s.sandbox.SIGNUP_COLUMNS.indexOf('Payment Status')];
  const key = { STRIPE_SECRET_KEY: 'rk_test_readonly' };

  it('marks a real, correct payment as Paid and sends the confirmation', () => {
    const s = loadScript(key, { stripe: goodPayment() });
    expect(s.post(full())).toEqual({ ok: true });
    expect(status(s)).toBe('Paid');
    expect(s.fetched[0]).toContain('/v1/payment_intents/pi_3TestPayment0001');
    expect(s.sent).toHaveLength(1);
  });

  it('refuses a payment that is not real, unpaid, the wrong amount, or for someone else', () => {
    const bad = [
      ['no such payment', { stripe: 404 }, {}],
      ['unpaid', { stripe: goodPayment({ status: 'requires_payment_method' }) }, {}],
      ['wrong amount', { stripe: goodPayment({ amount_received: 100 }) }, {}],
      ['wrong currency', { stripe: goodPayment({ currency: 'usd' }) }, {}],
      ['not a membership', { stripe: goodPayment({ metadata: { product: 'something-else' } }) }, {}],
      ['paid for another email', { stripe: goodPayment({ metadata: { product: 'full-membership', email: 'other@example.com' } }) }, {}],
      ['made-up id', { stripe: goodPayment() }, { stripePaymentIntentId: 'not-a-payment' }],
      ['no id at all', { stripe: goodPayment() }, { stripePaymentIntentId: '' }],
    ];
    for (const [name, opts, over] of bad) {
      const s = loadScript(key, opts);
      expect(s.post(full(over)).ok, name).toBe(false);
      expect(s.sheets['Form responses 1']?.rows.length ?? 1, name).toBe(1); // only the header row, no member
      expect(s.sent.map(m => m.to), name).toEqual(['uoa.alsa2020@gmail.com']); // only the committee is told; the person gets no welcome email
    }
  });

  it('one payment buys one membership', () => {
    const s = loadScript(key, { stripe: goodPayment({ metadata: { product: 'full-membership' } }) });
    expect(s.post(full()).ok).toBe(true);
    expect(s.post(full({ email: 'friend@example.com' })).ok).toBe(false);
    expect(s.sheets['Form responses 1'].rows).toHaveLength(2); // header + the first member
  });

  it('keeps the member but marks the row, and alerts the committee, when Stripe cannot be asked', () => {
    for (const opts of [{ stripe: 'down' }, { stripe: 500 }]) {
      const s = loadScript(key, opts);
      expect(s.post(full()).ok).toBe(true);
      expect(status(s)).toBe('Unverified');
      expect(s.sent.map(m => m.to)).toEqual(['uoa.alsa2020@gmail.com']); // the committee only: no "payment received" email
    }
    const noKey = loadScript({}, {});
    expect(noKey.post(full()).ok).toBe(true);
    expect(status(noKey)).toBe('Unverified');
  });

  it('never trusts the browser about being paid', () => {
    const s = loadScript(key, {});
    s.post(signup({ paymentStatus: 'Paid', paidUoA: 'Yes (via website)', stripePaymentIntentId: 'pi_3TestPayment0001' })); // a Social sign-up claiming it paid
    const row = s.sheets['Form responses 1'].rows.at(-1);
    expect(row[s.sandbox.SIGNUP_COLUMNS.indexOf('Payment Status')]).toBe('Free');
    expect(row[s.sandbox.SIGNUP_COLUMNS.indexOf('Paid (UoA)')]).toBe('Social (Free)');
    expect(row[s.sandbox.SIGNUP_COLUMNS.indexOf('Stripe PI')]).toBe('');
    expect(s.fetched).toHaveLength(0); // free sign-ups never touch Stripe
  });
});

describe('abuse limits', () => {
  it('sends one confirmation per address per ten minutes, but still saves the sign-up', () => {
    const s = loadScript();
    s.post(signup()); s.post(signup());
    expect(s.sheets['Form responses 1'].rows).toHaveLength(3);
    expect(s.sent).toHaveLength(1);
  });
  it('stops confirmation emails after the hourly cap', () => {
    const s = loadScript();
    for (let i = 0; i < 65; i++) s.post(signup({ email: `person${i}@example.com` }));
    expect(s.sent).toHaveLength(40);
    expect(s.sheets['Form responses 1'].rows).toHaveLength(66); // nobody is lost, only the emails stop
  });
  it('limits contact messages per sender and in total', () => {
    const s = loadScript();
    const msg = (email) => ({ formType: 'contact', name: 'Sam', email, message: 'hi' });
    expect(s.post(msg('a@example.com')).ok).toBe(true);
    expect(s.post(msg('a@example.com')).ok).toBe(false);
    for (let i = 0; i < 30; i++) s.post(msg(`p${i}@example.com`));
    expect(s.sent.filter(m => m.subject.startsWith('Website message'))).toHaveLength(20);
  });
  it('turns line breaks in names into spaces so they cannot reach an email header', () => {
    const s = loadScript();
    s.post({ formType: 'contact', name: 'Sam\r\nBcc: x@evil.example', email: 'sam@example.com', message: 'hi' });
    expect(s.sent[0].subject).not.toMatch(/[\r\n]/);
  });
  it('takes the script lock for sign-ups and says so when it is busy', () => {
    const s = loadScript();
    s.post(signup());
    expect(s.locks).toEqual(['script']);
    const busy = loadScript({}, { lockBusy: true });
    expect(busy.post(signup()).ok).toBe(false);
    expect(busy.sheets['Form responses 1']).toBeUndefined();
  });
});

describe('contact messages', () => {
  it('go to their own sheet and to the committee, with the sender as reply-to', () => {
    const s = loadScript();
    expect(s.post({ formType: 'contact', name: 'Sam', email: 'sam@example.com', message: 'Can I sponsor?' })).toEqual({ ok: true });
    expect(s.sheets.Contact.rows.at(-1).slice(1)).toEqual(['Sam', 'sam@example.com', 'Can I sponsor?']);
    expect(s.sheets['Form responses 1']).toBeUndefined(); // not a fake member
    expect(s.sent).toHaveLength(1);                       // to the committee only, no welcome email
    expect(s.sent[0]).toMatchObject({ to: 'uoa.alsa2020@gmail.com', replyTo: 'sam@example.com' });
  });
  it('are checked and formula-safe', () => {
    const s = loadScript();
    expect(s.post({ formType: 'contact', name: 'Sam', email: 'bad', message: 'hi' }).ok).toBe(false);
    expect(s.post({ formType: 'contact', name: '', email: 'sam@example.com', message: 'hi' }).ok).toBe(false);
    s.post({ formType: 'contact', name: '=1+1', email: 'sam@example.com', message: '@x' });
    expect(s.sheets.Contact.rows.at(-1).slice(1, 4)).toEqual(["'=1+1", 'sam@example.com', "'@x"]);
  });
});

describe('event blasts', () => {
  it('are refused without the secret token', () => {
    const noToken = loadScript({});
    expect(noToken.post({ action: 'notify', token: 'anything', event: { id: 'e' } })).toEqual({ ok: false, error: 'Unauthorized.' });
    const wrong = loadScript({ NOTIFY_TOKEN: 'right' });
    expect(wrong.post({ action: 'notify', token: 'wrong', event: { id: 'e' } }).ok).toBe(false);
    expect(wrong.sent).toHaveLength(0);
  });

  it('find opted-in members whichever way the header is written', () => {
    for (const header of [['First Name', 'Email', 'Promo Opt-In'], ['firstName', 'email', 'promoOptIn']]) {
      const s = loadScript();
      const sheet = s.sandbox.SpreadsheetApp.getActive().insertSheet('Form responses 1');
      sheet.rows.push(header, ['A', 'a@example.com', 'Yes'], ['B', 'b@example.com', 'No'], ['C', 'A@Example.com', 'Yes']);
      const people = s.sandbox.getOptedInMembers();
      expect(people.map(p => p.email)).toEqual(['a@example.com']); // opted in, once, lower-cased
    }
  });
});

describe('event blasts: locking, failures and resuming', () => {
  const setup = (opts, who) => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' }, opts);
    const sheet = s.sandbox.SpreadsheetApp.getActive().insertSheet('Form responses 1');
    sheet.rows.push(['First Name', 'Email', 'Promo Opt-In'], ...who);
    return s;
  };
  const blast = s => s.post({ action: 'notify', token: 'right', event: { id: 'cricket-2026', title: 'Cricket' } });
  const three = [['A', 'a@example.com', 'Yes'], ['B', 'bad@example.com', 'Yes'], ['C', 'c@example.com', 'Yes']];

  it('uses its own lock and refuses to run twice at once', () => {
    const s = setup({}, three);
    blast(s);
    expect(s.locks).toEqual(['user']);
    const busy = setup({ lockBusy: true }, three);
    expect(blast(busy).ok).toBe(false);
    expect(busy.sent).toHaveLength(0);
  });

  it('reports addresses it could not email, and a second run sends nothing more', () => {
    const s = setup({ failFor: ['bad@example.com'] }, three);
    const first = blast(s);
    expect(first).toMatchObject({ status: 'complete', sent: 2, total: 3, failed: ['bad@example.com'] });
    expect(s.sent.map(m => m.to)).toEqual(['a@example.com', 'c@example.com']);
    const again = blast(s);
    expect(again.status).toBe('duplicate');
    expect(again.failed).toEqual(['bad@example.com']);
    expect(s.sent).toHaveLength(2);
  });

  it('picks up where a crashed run stopped instead of emailing everyone again', () => {
    const s = setup({}, three);
    const sheet = s.sandbox.getOrCreateNotificationsSheet();
    // the state a run leaves behind if it dies after two emails: only C is still waiting
    s.sandbox.writeNotificationRow(sheet, 'cricket-2026', {
      title: 'Cricket', total: 3, sent: 2, status: 'partial', startedAt: new Date(),
      queueJson: JSON.stringify({ event: { id: 'cricket-2026', title: 'Cricket' }, recipients: [{ email: 'c@example.com', firstName: 'C' }] }),
      failedJson: '[]',
    });
    const res = blast(s);
    expect(res).toMatchObject({ status: 'complete', sent: 3, total: 3 });
    expect(s.sent.map(m => m.to)).toEqual(['c@example.com']);
  });
});

describe('the script and the website agree', () => {
  it('reads every field the Join form sends', () => {
    const read = new Set([...CODE.matchAll(/body\.(\w+)/g)].map(m => m[1]));
    // paidUoA / paidOther are sent for the sheet's sake but the server works them out itself (from Stripe), so they are not read
    const sent = Object.keys(signup()).filter(k => !['paidUoA', 'paidOther'].includes(k));
    for (const key of [...sent, 'stripePaymentIntentId']) expect(read.has(key), key).toBe(true);
  });
  it('reads every field the contact form sends', () => {
    const contact = fs.readFileSync('src/components/AskForm.jsx', 'utf8');
    const block = contact.slice(contact.indexOf("formType: 'contact'"), contact.indexOf('}),', contact.indexOf("formType: 'contact'")));
    for (const key of [...block.matchAll(/^\s*(\w+):/gm)].map(m => m[1])) expect(CODE.includes(key === 'formType' ? 'formType' : `body.${key}`), key).toBe(true);
  });
  it('documents the columns it really writes', () => {
    const s = loadScript();
    expect(s.sandbox.SIGNUP_COLUMNS).toHaveLength(25);
    expect(s.sandbox.SIGNUP_COLUMNS).not.toContain('Continuing 2027'); // no year baked into a column name
    expect(s.sandbox.SIGNUP_COLUMNS.slice(-3)).toEqual(['Membership Year', 'Submission ID', 'Welcome Email']);
    for (const name of s.sandbox.SIGNUP_COLUMNS) expect(CODE.slice(0, CODE.indexOf('*/')), name).toContain(name);
  });
});

describe('retries, bots and busy moments', () => {
  it('a retry of the same submission does not add a second row', () => {
    const s = loadScript();
    expect(s.post(signup({ submissionId: 'abc-1' }))).toEqual({ ok: true });
    expect(s.post(signup({ submissionId: 'abc-1' }))).toEqual({ ok: true });
    expect(s.sheets['Form responses 1'].rows).toHaveLength(2);
  });
  it('a filled honeypot field saves and sends nothing', () => {
    const s = loadScript();
    expect(s.post(signup({ website: 'http://spam.example' })).ok).toBe(true);
    expect(s.post({ formType: 'contact', name: 'Bot', email: 'bot@example.com', message: 'hi', website: 'x' }).ok).toBe(true);
    expect(s.sheets).toEqual({});
    expect(s.sent).toHaveLength(0);
  });
  it('tells the website it can retry when the sheet is busy', () => {
    expect(loadScript({}, { lockBusy: true }).post(signup())).toMatchObject({ ok: false, retry: true });
  });
  it('records the membership year', () => {
    const s = loadScript();
    s.post(signup());
    expect(s.col('Membership Year')).toBe('2026');
  });
});

describe('event email consent', () => {
  const optIn = s => s.sheets['Form responses 1'].rows.at(-1)[s.sandbox.SIGNUP_COLUMNS.indexOf('Promo Opt-In')];

  it('stays Pending, and gets no blast, until the emailed link is used', () => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' });
    s.post(signup({ promoOptIn: 'Yes' }));
    expect(optIn(s)).toBe('Pending');
    expect(s.sandbox.getOptedInMembers()).toEqual([]);
    const link = linkIn(s.sent[0], 'confirm');
    expect(press(s, link)).toEqual({ ok: true });
    expect(optIn(s)).toBe('Yes');
    expect(s.sandbox.getOptedInMembers().map(p => p.email)).toEqual(['test@example.com']);
  });

  it('unsubscribe links work, and a forged one does nothing', () => {
    const s = loadScript();
    s.post(signup({ promoOptIn: 'Yes' }));
    press(s, linkIn(s.sent[0], 'confirm'));
    const forged = linkIn(s.sent[0], 'unsubscribe').replace(/s=\w+/, 's=deadbeef');
    expect(press(s, forged).ok).toBe(false);
    // a confirm signature must not unsubscribe either
    expect(press(s, linkIn(s.sent[0], 'confirm').replace('a=confirm', 'a=unsubscribe')).ok).toBe(false);
    expect(optIn(s)).toBe('Yes');
    press(s, linkIn(s.sent[0], 'unsubscribe'));
    expect(optIn(s)).toBe('No');
    expect(s.sandbox.getOptedInMembers()).toEqual([]);
  });

  it('links to our own page, never to Google, and keeps the address out of server logs', () => {
    const s = loadScript();
    s.post(signup({ promoOptIn: 'Yes' }));
    const home = fs.readFileSync('index.html', 'utf8').match(/rel="canonical" href="([^"]+)"/)[1];
    for (const action of ['confirm', 'unsubscribe']) {
      const url = new URL(linkIn(s.sent[0], action));
      expect(url.origin + url.pathname).toBe(home + 'emails.html');
      expect(url.search).toBe('');
      expect(s.sent[0].htmlBody).toContain(url.href.replace(/&/g, '&amp;'));
    }
    expect(s.sent[0].htmlBody).not.toContain('script.google.com');
    expect(fs.existsSync('emails.html')).toBe(true);
  });

  it('asks the page to try again when the sheet is busy', () => {
    const s = loadScript();
    s.post(signup({ promoOptIn: 'Yes' }));
    s.opts.lockBusy = true;
    expect(press(s, linkIn(s.sent[0], 'confirm'))).toMatchObject({ ok: false, retry: true });
  });

  it('sends people with an older link on to the page, and changes nothing', () => {
    const s = loadScript();
    s.post(signup({ promoOptIn: 'Yes' }));
    const link = linkIn(s.sent[0], 'confirm');
    const { action: a, email: e, signature: sig } = readEmailLink(new URL(link).hash);
    const page = s.sandbox.doGet({ parameter: { a, e, s: sig, go: '1' } });
    expect(page.text ?? page.html).toContain(link.replace(/&/g, '&amp;'));
    expect(optIn(s)).toBe('Pending');
  });

  it('the page ignores links that are cut off or made up', () => {
    for (const hash of ['', '#a=confirm', '#a=confirm&e=x%40y.co', '#a=delete&e=x%40y.co&s=1']) expect(readEmailLink(hash)).toBeNull();
    expect(readEmailLink('#a=confirm&e=a%2Bb%40y.co&s=1').email).toBe('a+b@y.co');
  });
});

describe('long blasts', () => {
  const people = n => Array.from({ length: n }, (_, i) => [`P${i}`, `person${i}@example.com`, 'Yes']);
  const setup = (opts, who) => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' }, opts);
    s.sandbox.SpreadsheetApp.getActive().insertSheet('Form responses 1').rows.push(['First Name', 'Email', 'Promo Opt-In'], ...who);
    s.sheets['Form responses 1'].maxRows = 5000;
    return s;
  };
  const blast = s => s.post({ action: 'notify', token: 'right', event: { id: 'e1', title: 'Big' } });

  it('never puts the whole list in one cell, and resumes where it stopped', () => {
    const opts = { quota: 25 };
    const s = setup(opts, people(2000));
    expect(blast(s)).toMatchObject({ status: 'partial', sentThisRun: 20, remaining: 1980, total: 2000 });
    const cells = Object.values(s.sheets).flatMap(sh => sh.rows.flat()).filter(c => typeof c === 'string');
    expect(Math.max(...cells.map(c => c.length))).toBeLessThan(50000);
    opts.quota = 25;   // the next day
    expect(blast(s)).toMatchObject({ status: 'partial', sentTotal: 40 });
    expect(new Set(s.sent.map(m => m.to)).size).toBe(40);
  });

  it('empties the queue once everyone has been emailed', () => {
    const s = setup({}, people(3));
    expect(blast(s).status).toBe('complete');
    expect(s.sheets['Notification queue'].rows).toHaveLength(1);
  });
});

describe('daily payment check', () => {
  const key = { STRIPE_SECRET_KEY: 'rk_test_readonly' };
  const paid = (over = {}) => ({ ...goodPayment(), created: NOW / 1000 - 7200, latest_charge: { billing_details: { name: 'Test User', email: 'test@example.com' } }, ...over });
  const col = (s, name) => s.sheets['Form responses 1'].rows.at(-1)[s.sandbox.SIGNUP_COLUMNS.indexOf(name)];

  it('adds a row for a payment that never signed up, once, and fills it in if the details arrive', () => {
    const opts = { list: [paid()], stripe: goodPayment() };
    const s = loadScript(key, opts);
    s.sandbox.reconcilePayments();
    s.sandbox.reconcilePayments();
    expect(s.sheets['Form responses 1'].rows).toHaveLength(2);
    expect(col(s, 'Payment Status')).toBe('Paid (recovered)');
    s.opts.stripe = 'down';   // the details would be lost if this counted as a repeat
    expect(s.post(signup({ membership: 'Full Member', stripePaymentIntentId: 'pi_3TestPayment0001' }))).toMatchObject({ ok: false, retry: true });
    s.opts.stripe = goodPayment();
    expect(s.post(signup({ membership: 'Full Member', stripePaymentIntentId: 'pi_3TestPayment0001' }))).toEqual({ ok: true });
    expect(s.sheets['Form responses 1'].rows).toHaveLength(2);
    expect(col(s, 'Payment Status')).toBe('Paid');
    expect(col(s, 'UPI')).toBe('abcd123');
  });

  it('marks refunds and upgrades rows that could not be checked at sign-up', () => {
    const opts = { list: [paid()], stripe: 'down' };
    const s = loadScript(key, opts);
    s.post(signup({ membership: 'Full Member', stripePaymentIntentId: 'pi_3TestPayment0001' }));
    expect(col(s, 'Payment Status')).toBe('Unverified');
    s.sandbox.reconcilePayments();
    expect(col(s, 'Payment Status')).toBe('Paid');
    opts.list = [paid({ latest_charge: { refunded: true } })];
    s.sandbox.reconcilePayments();
    expect(col(s, 'Payment Status')).toBe('Refunded');
  });
});

const KEY = { STRIPE_SECRET_KEY: 'rk_test_readonly' };
const PI = 'pi_3TestPayment0001';
const COMMITTEE = 'uoa.alsa2020@gmail.com';
const full = (over = {}) => signup({ membership: 'Full Member', stripePaymentIntentId: PI, ...over });
const payment = (id, email, over = {}) => goodPayment({
  id, created: NOW / 1000 - 7200, metadata: { product: 'full-membership', email },
  latest_charge: { billing_details: { name: 'Test User', email } }, ...over,
});
const toMembers = s => s.sent.filter(m => m.to !== COMMITTEE);
const alerts = s => s.sent.filter(m => m.to === COMMITTEE);

describe('running as a web app', () => {
  it('a sign-up is saved while a blast is running', () => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' });
    s.sandbox.getOrCreateMembersSheet();
    s.sheets['Form responses 1'].rows.push(['', 'A', '', 'a@example.com', ...Array(14).fill(''), 'Yes']);
    let during;
    s.opts.onSend = o => { if (o.to === 'a@example.com') during = s.post(signup()); };
    expect(s.post({ action: 'notify', token: 'right', event: { id: 'e', title: 'E' } }).status).toBe('complete');
    expect(during).toEqual({ ok: true });
  });
  it('falls back to the stored spreadsheet id when there is no active spreadsheet', () => {
    const s = loadScript();
    s.sandbox.setupOnce();
    expect(s.props.SHEET_ID).toBe('sheet-id');
    s.opts.noActive = true;
    expect(s.post(signup())).toEqual({ ok: true });
    expect(s.post({ formType: 'contact', name: 'Sam', email: 'sam@example.com', message: 'hi' })).toEqual({ ok: true });
    expect(CODE.match(/SpreadsheetApp\.getActive\(/g)).toHaveLength(1);   // everything else uses book()
  });
  it('setupOnce stops when the committee has its own columns where the script would write', () => {
    const s = loadScript();
    const sheet = s.sandbox.getOrCreateMembersSheet();
    sheet.rows[0][s.sandbox.SIGNUP_COLUMNS.indexOf('Membership Year')] = 'T-shirt size';
    expect(() => s.sandbox.setupOnce()).toThrow(/T-shirt size/);
    expect(s.triggers).toHaveLength(0);
  });
  it('setupOnce creates each trigger once', () => {
    const s = loadScript();
    s.sandbox.setupOnce(); s.sandbox.setupOnce();
    expect(s.triggers.map(t => t.name)).toEqual(['reconcilePayments', 'hourlyChores']);
    expect(s.triggers[1].everyHours).toBe(1);
  });
  it('asks for a retry after an unexpected error, but not for junk', () => {
    const s = loadScript({}, { noActive: true });   // and no SHEET_ID
    expect(s.post(signup())).toEqual({ ok: false, retry: true, error: 'Something went wrong.' });
    expect(alerts(s)).toHaveLength(1);
    expect(s.post(null)).toEqual({ ok: false, error: 'Something went wrong.' });
    expect(alerts(s)).toHaveLength(1);
  });
  it('a contact message that could not be saved can be sent again at once', () => {
    const s = loadScript({}, { noActive: true });
    const msg = { formType: 'contact', name: 'Sam', email: 'sam@example.com', message: 'hi' };
    expect(s.post(msg).retry).toBe(true);
    s.opts.noActive = false;
    expect(s.post(msg)).toEqual({ ok: true });
  });
});

describe('paid sign-ups that do not go smoothly', () => {
  it('ignores the honeypot once there is a payment', () => {
    const s = loadScript(KEY, { stripe: goodPayment() });
    s.post(full({ website: 'https://autofilled.example' }));
    expect(s.col('Payment Status')).toBe('Paid');
  });
  it('accepts a corrected email when the payment was made with paidEmail', () => {
    const s = loadScript(KEY, { stripe: goodPayment() });
    expect(s.post(full({ email: 'right@example.com' })).ok).toBe(false);
    expect(s.post(full({ email: 'right@example.com', paidEmail: 'someone@example.com' })).ok).toBe(false);
    expect(s.post(full({ email: 'right@example.com', paidEmail: 'Test@example.com' }))).toEqual({ ok: true });
    expect(s.col('Email')).toBe('right@example.com');
  });
  it('puts corrected details on the row that was already saved', () => {
    const s = loadScript(KEY, { stripe: goodPayment() });
    s.post(full({ submissionId: 'same' }));
    const fixed = full({ submissionId: 'same', email: 'right@example.com', paidEmail: 'test@example.com' });
    s.opts.stripe = 'down';
    expect(s.post(fixed)).toMatchObject({ ok: false, retry: true });
    s.opts.stripe = goodPayment();
    expect(s.post(fixed)).toEqual({ ok: true });
    expect(s.post(fixed)).toEqual({ ok: true });
    expect(s.members()).toHaveLength(1);
    expect(s.col('Email')).toBe('right@example.com');
    expect(toMembers(s).map(m => m.to)).toEqual(['test@example.com', 'right@example.com']);
    // somebody else cannot take the row over
    expect(s.post(full({ email: 'thief@example.com', paidEmail: 'test@example.com' })).ok).toBe(false);
    expect(s.col('Email')).toBe('right@example.com');
  });
  it('refuses an unconfirmed sign-up quietly when the charge failed', () => {
    const s = loadScript(KEY, { stripe: goodPayment({ status: 'requires_payment_method' }) });
    const res = s.post(full({ unconfirmed: true }));
    expect(res.ok).toBe(false);
    expect(res.retry).toBeUndefined();
    expect(s.sent).toHaveLength(0);
    expect(s.members()).toHaveLength(0);
  });
  it('saves nothing for an unconfirmed sign-up while Stripe cannot be asked, and saves it once it can', () => {
    const s = loadScript(KEY, { stripe: 'down' });
    expect(s.post(full({ unconfirmed: true }))).toMatchObject({ ok: false, retry: true });
    expect(s.members()).toHaveLength(0);
    expect(s.sent).toHaveLength(0);
    s.opts.stripe = goodPayment();
    expect(s.post(full({ unconfirmed: true }))).toEqual({ ok: true });
    expect(s.col('Payment Status')).toBe('Paid');
  });
  it('takes the membership year from the payment, in New Zealand time', () => {
    const newYear = Date.UTC(2027, 0, 1, 2);                      // 1 January 2027, 15:00 NZ
    const s = loadScript(KEY, { now: newYear, stripe: goodPayment({ created: Date.UTC(2026, 11, 31, 10, 30) / 1000 }) });   // 23:30 NZ
    s.post(full());
    expect(s.col('Membership Year')).toBe('2026');
    s.opts.stripe = goodPayment({ created: Date.UTC(2026, 11, 31, 11, 30) / 1000 });                                          // 00:30 NZ
    s.post(full({ stripePaymentIntentId: 'pi_3TestPayment0002' }));
    expect(s.col('Membership Year')).toBe('2027');
    s.opts.stripe = 'down';
    s.post(full({ stripePaymentIntentId: 'pi_3TestPayment0003' }));
    expect(s.col('Membership Year')).toBe('2027');                // falls back to now
  });
  it('sends at most 5 "check by hand" alerts an hour and still saves everyone', () => {
    const s = loadScript(KEY, { stripe: 'down' });
    for (let i = 0; i < 9; i++) s.post(full({ email: `p${i}@example.com`, stripePaymentIntentId: `pi_3TestPayment000${i}` }));
    expect(s.members()).toHaveLength(9);
    expect(alerts(s)).toHaveLength(5);
    s.clock.now += 60 * MINUTE;
    s.post(full({ email: 'late@example.com', stripePaymentIntentId: 'pi_3TestPayment0099' }));
    expect(alerts(s)).toHaveLength(6);
    expect(Object.keys(s.props).filter(k => k.startsWith('CAP_'))).toEqual(['CAP_unverified-alert']);   // one property, overwritten
  });
});

describe('recognising repeats', () => {
  it('finds the submission id on the sheet, however long ago it was', () => {
    const s = loadScript();
    s.post(signup({ submissionId: 'abc-1' }));
    expect(s.col('Submission ID')).toBe('abc-1');
    s.clock.now += 7 * 24 * 60 * MINUTE;   // the cache is long empty
    expect(s.post(signup({ submissionId: 'abc-1' }))).toEqual({ ok: true });
    expect(s.members()).toHaveLength(1);
  });
  it('going from Social to Full on the same page is not a repeat', () => {
    const s = loadScript(KEY, { stripe: goodPayment() });
    s.post(signup({ submissionId: 'abc-1' }));
    s.post(full({ submissionId: 'abc-1' }));
    expect(s.members().map(r => s.col('Payment Status', r))).toEqual(['Free', 'Paid']);
  });
});

describe('welcome emails are never lost', () => {
  const state = s => s.members().map(r => s.col('Welcome Email', r));

  it('waits after the hourly cap and is sent by the hourly run', () => {
    const s = loadScript({}, { quota: 1000 });
    for (let i = 0; i < 45; i++) s.post(signup({ email: `p${i}@example.com` }));
    expect(state(s).filter(x => x === 'Waiting')).toHaveLength(5);
    s.clock.now += 60 * MINUTE;
    s.sandbox.hourlyChores();
    s.sandbox.hourlyChores();
    expect(new Set(state(s))).toEqual(new Set(['Sent']));
    expect(s.sent.map(m => m.to).sort()).toEqual(Array.from({ length: 45 }, (_, i) => `p${i}@example.com`).sort());
  });
  it('paid members are not held back by the Social cap, an earlier email or the Social reserve', () => {
    const s = loadScript(KEY, { stripe: goodPayment({ metadata: { product: 'full-membership' } }) });
    for (let i = 0; i < 41; i++) s.post(signup({ email: `p${i}@example.com` }));
    s.opts.quota = 20;
    s.post(full({ email: 'p1@example.com' }));
    expect(s.col('Welcome Email')).toBe('Sent');
    s.clock.now += 60 * MINUTE;
    s.post(signup({ email: 'later@example.com' }));
    expect(s.col('Welcome Email')).toBe('Waiting');   // 19 left: kept for paid members and alerts
  });
  it('tells Full members the end date from the year they paid, and Social members nothing about it', () => {
    const lateDecember = Date.UTC(2025, 11, 30) / 1000;
    const s = loadScript(KEY, { stripe: goodPayment({ created: lateDecember }) });
    s.post(full());
    for (const text of [s.sent[0].body, s.sent[0].htmlBody]) expect(text).toContain('until 31 December 2025');
    const social = loadScript();
    social.post(signup());
    expect(social.sent[0].body + social.sent[0].htmlBody).not.toContain('31 December');
  });
  it('a repeat for the same address within ten minutes stays blank', () => {
    const s = loadScript();
    s.post(signup()); s.post(signup());
    expect(state(s)).toEqual(['Sent', '']);
  });
  it('an unverified Full member is owed nothing yet', () => {
    const s = loadScript(KEY, { stripe: 'down' });
    s.post(full());
    expect(state(s)).toEqual(['']);
  });
  it('says Sent before sending, outside the lock, and goes back to Waiting on the right row if it throws', () => {
    const s = loadScript({}, { failFor: ['test@example.com'] });
    let before;
    s.opts.onSend = () => {
      before = state(s)[0];
      s.sheets['Form responses 1'].rows.splice(1, 0, ['someone sorted the sheet']);
    };
    s.post(signup());
    expect(before).toBe('Sent');
    expect(state(s)).toEqual([undefined, 'Waiting']);
    s.opts.onSend = null; s.opts.failFor = [];
    s.post(signup({ email: 'b@example.com' }));
    expect(s.sent[0].locksHeld).toEqual([]);
  });
  it('sends paid members first, in small batches, and leaves the Social reserve alone', () => {
    const s = loadScript(KEY, { quota: 5, stripe: id => goodPayment({ id, metadata: { product: 'full-membership' } }) });
    for (let i = 0; i < 3; i++) s.post(signup({ email: `social${i}@example.com` }));
    for (let i = 0; i < 22; i++) s.post(full({ email: `paid${i}@example.com`, stripePaymentIntentId: `pi_3TestPayment01${i + 10}` }));
    expect(new Set(state(s))).toEqual(new Set(['Waiting']));
    s.clock.now += 60 * MINUTE; s.opts.quota = 53;
    s.sandbox.sendWaitingWelcomes();
    expect(s.sent).toHaveLength(20);
    expect(s.sent.every(m => m.to.startsWith('paid'))).toBe(true);
    s.sandbox.sendWaitingWelcomes();   // 33 left: 2 paid, then 1 Social reaches the reserve of 30
    expect(s.sent.slice(20).map(m => m.to)).toEqual(['paid20@example.com', 'paid21@example.com', 'social0@example.com']);
    expect(state(s).filter(x => x === 'Waiting')).toHaveLength(2);
  });
  it('marks a waiting email Failed when the address bounces, but Waiting when the quota ran out', () => {
    const s = loadScript(KEY, { quota: 5, stripe: goodPayment() });
    s.post(full());
    s.opts.quota = 50; s.opts.failFor = ['test@example.com'];
    s.opts.onSend = () => { s.opts.quota = 0; };
    s.sandbox.sendWaitingWelcomes();
    expect(state(s)).toEqual(['Waiting']);
    s.opts.onSend = null; s.opts.quota = 50;
    s.sandbox.sendWaitingWelcomes();
    expect(state(s)).toEqual(['Failed']);
    s.sandbox.sendWaitingWelcomes();
    expect(s.sent).toHaveLength(0);
  });
});

describe('the daily check knows what the committee did', () => {
  it('records payment ids only, and does not bring back a deleted row', () => {
    const s = loadScript(KEY, { list: [payment(PI, 'test@example.com')] });
    s.sandbox.reconcilePayments();
    expect(s.members()).toHaveLength(1);
    expect(s.col('Welcome Email')).toBe('');
    expect(toMembers(s)).toHaveLength(0);        // a bare row gets no welcome email
    expect(s.sheets['Payments seen'].rows).toEqual([['Payment ID'], [PI]]);
    s.sheets['Form responses 1'].deleteRows(2, 1);
    s.sandbox.reconcilePayments();
    expect(s.members()).toHaveLength(0);
    expect(alerts(s)).toHaveLength(1);
  });
  it('reports a second payment by the same person once and adds no row', () => {
    const s = loadScript(KEY, { stripe: goodPayment(), list: [payment('pi_3TestPayment0002', 'test@example.com'), payment(PI, 'test@example.com')] });
    s.post(full());
    s.sandbox.reconcilePayments(); s.sandbox.reconcilePayments();
    expect(s.members()).toHaveLength(1);
    expect(alerts(s)).toHaveLength(1);
    expect(alerts(s)[0].body).toMatch(/double payment.*pi_3TestPayment0002/);
    // the same person paying in another year is a renewal, not a double payment
    s.opts.list = [payment('pi_3TestPayment0003', 'test@example.com', { created: Date.UTC(2025, 5, 1) / 1000 })];
    s.sandbox.reconcilePayments();
    expect(s.members()).toHaveLength(2);
    expect(s.col('Membership Year')).toBe('2025');
  });
  it('tells part refunds, refunds and disputes apart, in both columns', () => {
    const s = loadScript(KEY, { stripe: goodPayment() });
    s.post(full());
    for (const [charge, word] of [[{ amount_refunded: 500 }, 'Part refunded'], [{ refunded: true, amount_refunded: 1000 }, 'Refunded'], [{ disputed: true }, 'Disputed']]) {
      s.opts.list = [payment(PI, 'test@example.com', { latest_charge: charge })];
      s.sandbox.reconcilePayments();
      expect(s.col('Payment Status')).toBe(word);
      expect(s.col('Paid (UoA)')).toBe(word);
      expect(s.col('Paid (Other)')).toBe('');
    }
  });
  it('upgrades an unverified row, also after an email correction, and sends its welcome email', () => {
    const s = loadScript(KEY, { stripe: 'down' });
    s.post(full({ email: 'right@example.com', paidEmail: 'test@example.com' }));
    expect(s.col('Payment Status')).toBe('Unverified');
    s.opts.list = [payment(PI, 'test@example.com', { created: Date.UTC(2025, 11, 1) / 1000 })];
    s.sandbox.reconcilePayments();
    expect(['Payment Status', 'Paid (UoA)', 'Membership Year', 'Welcome Email'].map(n => s.col(n))).toEqual(['Paid', 'Yes (via website)', '2025', 'Sent']);
    expect(toMembers(s).map(m => m.to)).toEqual(['right@example.com']);
  });
  it('leaves an unverified row alone when the payment was made with another email', () => {
    const s = loadScript(KEY, { stripe: 'down', list: [payment(PI, 'other@example.com')] });
    s.post(full());
    s.sandbox.reconcilePayments();
    expect(s.col('Payment Status')).toBe('Unverified');
  });
  it('sends Stripe an address without raw brackets', () => {
    const s = loadScript(KEY, { list: [] });
    s.sandbox.reconcilePayments();
    expect(s.fetched[0]).toContain('created%5Bgte%5D=');
    expect(s.fetched[0]).toContain('expand%5B%5D=data.latest_charge');
  });
});

describe('checkPaidRows', () => {
  it('emails one list of Paid rows Stripe rejects and changes nothing', () => {
    const s = loadScript(KEY, { stripe: id => goodPayment({ id, metadata: { product: 'full-membership' } }) });
    for (const n of [1, 2, 3]) s.post(full({ email: `p${n}@example.com`, stripePaymentIntentId: `pi_3TestPayment000${n}` }));
    s.post(signup({ email: 'free@example.com' }));
    const before = JSON.stringify(s.sheets);
    s.opts.stripe = id => (id.endsWith('1') ? goodPayment({ id, metadata: { product: 'full-membership' } }) : 404);
    s.sandbox.checkPaidRows();
    expect(JSON.stringify(s.sheets)).toBe(before);
    expect(alerts(s)).toHaveLength(1);
    expect(alerts(s)[0].body).toMatch(/Row 3: .*p2@example\.com[^]*Row 4: .*p3@example\.com/);
    expect(alerts(s)[0].body).not.toMatch(/p1@|free@/);
  });
  it('stops with a clear message when Stripe cannot be asked', () => {
    const s = loadScript(KEY, { stripe: goodPayment() });
    s.post(full());
    s.opts.stripe = 'down';
    expect(() => s.sandbox.checkPaidRows()).toThrow(/could not reach Stripe/);
    expect(alerts(s)).toHaveLength(0);
  });
});

describe('sheets that are too small or made by an older script', () => {
  it('adds the missing columns and headers', () => {
    const s = loadScript();
    const old = s.sheets['Form responses 1'] = makeSheet(1000, 23);
    old.rows.push(s.sandbox.SIGNUP_COLUMNS.slice(0, 21));
    expect(s.post(signup())).toEqual({ ok: true });
    expect(old.maxColumns).toBe(25);
    expect(old.rows[0]).toEqual([...s.sandbox.SIGNUP_COLUMNS]);
  });
  it('makes room for a long queue, and can empty a queue that fills the whole grid', () => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' });
    const queue = s.sheets['Notification queue'] = makeSheet(2, 3);
    queue.rows.push(['eventId', 'email', 'firstName']);
    s.sandbox.enqueue('one', [{ email: 'a@example.com' }, { email: 'b@example.com' }]);
    s.sandbox.enqueue('two', [{ email: 'c@example.com' }]);
    expect(queue.maxRows).toBe(4);
    s.sandbox.clearQueue('one');                                   // leaves blank rows above event two
    expect(s.sandbox.readQueue('one')).toEqual([]);
    expect(s.sandbox.readQueue('two').map(p => p.email)).toEqual(['c@example.com']);
    s.sandbox.clearQueue('two');
    expect(queue.rows).toHaveLength(1);
    s.sandbox.enqueue('three', [{ email: 'd@example.com' }]);
    expect(s.sandbox.readQueue('three')).toHaveLength(1);
    expect(queue.maxRows).toBe(4);                                 // the emptied rows are used again
  });
});

describe('blasts that are interrupted', () => {
  const setup = (n, opts = {}) => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' }, { quota: 1000, ...opts });
    s.sandbox.SpreadsheetApp.getActive().insertSheet('Form responses 1').rows.push(['First Name', 'Email', 'Promo Opt-In'],
      ...Array.from({ length: n }, (_, i) => [`P${i}`, `p${i}@example.com`, 'Yes']));
    return s;
  };
  const blast = s => s.post({ action: 'notify', token: 'right', event: { id: 'e1', title: 'Big' } });

  it('stops when the quota runs out and starts again with the person it stopped at', () => {
    const s = setup(8);
    s.opts.onSend = o => { if (o.to === 'p3@example.com') s.opts.quota = 0; };
    expect(blast(s)).toMatchObject({ status: 'partial', sentThisRun: 3, remaining: 5, failed: [] });
    s.opts.onSend = null; s.opts.quota = 1000;
    expect(blast(s)).toMatchObject({ status: 'complete', sent: 8, failed: [] });
    expect(s.sent.map(m => m.to)).toEqual(Array.from({ length: 8 }, (_, i) => `p${i}@example.com`));
  });
  it('respects someone who unsubscribes while it is running, and saves its progress for real', () => {
    const s = setup(12);
    s.opts.onSend = o => { if (o.to === 'p1@example.com') s.sandbox.unsubscribe('p9@example.com'); };
    expect(blast(s).status).toBe('complete');
    expect(s.sent.map(m => m.to)).not.toContain('p9@example.com');
    expect(s.counts.flush).toBeGreaterThanOrEqual(4);              // start, 5, 10, end
  });
  it('is carried on by the hourly run, in the New Zealand daytime only', () => {
    const s = setup(8);
    s.opts.onSend = o => { if (o.to === 'p3@example.com') s.opts.quota = 0; };
    blast(s);
    s.opts.onSend = null; s.opts.quota = 1000;
    for (const [hour, total] of [[8, 3], [20, 3], [9, 8]]) {       // NZ is UTC+12 in June
      s.clock.now = Date.UTC(2026, 5, 6, hour - 12, 30);
      s.sandbox.hourlyChores();
      expect(s.sent, `${hour}:30`).toHaveLength(total);
    }
  });
  it('the hourly run tries again when the lock was busy', () => {
    const s = setup(8);
    s.opts.onSend = o => { if (o.to === 'p3@example.com') s.opts.quota = 0; };
    blast(s);
    Object.assign(s.opts, { onSend: null, quota: 1000, lockBusy: 'user' });
    s.clock.now = Date.UTC(2026, 5, 5, 22);                        // 10:00 NZ
    s.sandbox.resumeNotifications();
    expect(s.sent).toHaveLength(3);
    s.opts.lockBusy = false;
    s.sandbox.hourlyChores();
    expect(s.sent).toHaveLength(8);
  });
});

describe('changing your mind about event emails', () => {
  it('the confirm link subscribes again after unsubscribing', () => {
    const s = loadScript();
    s.post(signup({ promoOptIn: 'Yes' }));
    s.sandbox.unsubscribe('test@example.com');
    expect(s.sandbox.getOptedInMembers()).toEqual([]);
    press(s, linkIn(s.sent[0], 'confirm'));
    expect(s.col('Promo Opt-In')).toBe('Yes');
    expect(s.sandbox.getOptedInMembers().map(p => p.email)).toEqual(['test@example.com']);
  });
});

describe('helpers', () => {
  const { sandbox } = loadScript();
  it('cell() only prefixes dangerous starts', () => {
    expect(sandbox.cell('=A1')).toBe("'=A1"); expect(sandbox.cell('hello')).toBe('hello'); expect(sandbox.cell('')).toBe('');
  });
  it('cell() keeps the leading zero of phone numbers and student IDs', () => {
    expect(sandbox.cell('0211234567')).toBe("'0211234567"); expect(sandbox.cell('0')).toBe('0'); expect(sandbox.cell('2028')).toBe('2028');
    const s = loadScript();
    s.post(signup({ phone: '021 123 4567', universityId: '012345678' }));
    const saved = s.sheets['Form responses 1'].getDataRange().getValues().at(-1);   // as the committee sees it
    expect(s.col('Phone', saved)).toBe('021 123 4567');
    expect(s.col('Student ID (UoA)', saved)).toBe('012345678');
  });
  it('isValidEmail() refuses lists', () => {
    expect(sandbox.isValidEmail('a@b.co')).toBe(true); expect(sandbox.isValidEmail('a@b.co,c@d.co')).toBe(false);
  });
});

describe('version marker', () => {
  it('the live URL prints the version so a stale deployment is easy to spot', () => {
    const s = loadScript();
    const version = CODE.match(/SCRIPT_VERSION\s*=\s*'([^']+)'/)[1];
    expect(s.sandbox.doGet().text).toContain('Version ' + version);
  });
});
