// The real apps-script.gs, run in a Node sandbox with stand-ins for Google's services (Sheets, Mail,
// Properties). Nothing is sent and no sheet is touched; this checks what the script WOULD do with a
// sign-up, a contact message or a blast request, and that it agrees with what the website sends.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { SITE } from '../src/data/site.js';
import { EMPTY_FORM, UOA, buildSignupPayload } from '../src/utils/joinForm.js';

const CODE = fs.readFileSync('apps-script.gs', 'utf8');

// `stripe` decides what the pretend Stripe answers: a payment object, an HTTP status number, or 'down'.
function loadScript(props = {}, opts = {}) {
  const sheets = {};
  const sent = [];
  const formatCalls = [];
  const locks = [];
  const fetched = [];
  const cacheStore = new Map();
  const makeSheet = () => ({
    rows: [],
    appendRow(r) { this.rows.push(r); },
    getRange(r, c) {
      const self = this;
      return {
        setValues(v) { v.forEach((row, i) => { self.rows[r - 1 + i] = self.rows[r - 1 + i] || []; row.forEach((x, j) => { self.rows[r - 1 + i][c - 1 + j] = x; }); }); return this; },
        setValue(x) { self.rows[r - 1] = self.rows[r - 1] || []; self.rows[r - 1][c - 1] = x; return this; },
        getValue() { return (self.rows[r - 1] || [])[c - 1]; },
        setFontWeight() { return this; },
      };
    },
    setFrozenRows() {},
    getDataRange() { return { getValues: () => this.rows }; },
    getLastRow() { return this.rows.length; },
    deleteRows(start, n) { this.rows.splice(start - 1, n); },
  });
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet()) };
  const lock = kind => ({ tryLock() { locks.push(kind); return opts.lockBusy !== true; }, releaseLock() {} });
  const sandbox = {
    SpreadsheetApp: { getActive: () => ss },
    MailApp: {
      sendEmail: o => { if (opts.failFor && opts.failFor.includes(o.to)) throw new Error('Invalid email: ' + o.to); sent.push(o); },
      getRemainingDailyQuota: () => opts.quota ?? 100,
    },
    Utilities: {
      formatDate: (...a) => { formatCalls.push(a); return '2026-06-05 15:04:05'; },
      getUuid: () => 'uuid-for-tests',
      computeHmacSha256Signature: (value, key) => [...crypto.createHmac('sha256', key).update(value).digest()].map(b => (b > 127 ? b - 256 : b)),
    },
    HtmlService: { createHtmlOutput: html => ({ html, setTitle() { return this; }, addMetaTag() { return this; } }) },
    ContentService: { createTextOutput: text => ({ text, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getDocumentLock: () => lock('doc'), getScriptLock: () => lock('script') },
    CacheService: { getScriptCache: () => ({ get: k => cacheStore.get(k) ?? null, put: (k, v) => { cacheStore.set(k, v); } }) },
    UrlFetchApp: {
      fetch: url => {
        fetched.push(url);
        if (opts.list && url.includes('/payment_intents?')) {
          return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ data: opts.list, has_more: false }) };
        }
        if (opts.stripe === 'down') throw new Error('DNS failure');
        const code = typeof opts.stripe === 'number' ? opts.stripe : opts.stripe ? 200 : 404;
        return { getResponseCode: () => code, getContentText: () => JSON.stringify(opts.stripe && typeof opts.stripe === 'object' ? opts.stripe : {}) };
      },
    },
    ScriptApp: { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => ({ timeBased: () => ({ at: () => ({ create() {} }), everyDays: () => ({ atHour: () => ({ create() {} }) }) }) }) },
    Logger: { log() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(CODE, sandbox);
  const post = body => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  return { sandbox, sheets, sent, formatCalls, locks, fetched, post };
}

// what Stripe returns for a good membership payment (override a field to make a bad one)
const goodPayment = (over = {}) => ({
  id: 'pi_3TestPayment0001', status: 'succeeded', amount: 1000, amount_received: 1000, currency: 'nzd',
  metadata: { product: 'full-membership', email: 'test@example.com' }, ...over,
});

const signup = (over = {}) => ({
  ...buildSignupPayload({ ...EMPTY_FORM, firstName: 'Test', lastName: 'User', email: 'test@example.com', university: UOA, atUoA: 'Yes', upi: 'abcd123', field: 'Bachelor of Commerce', year: 'Year 2', gradYear: '2028' }, 'social'),
  ...over,
});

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
  it('takes the document lock for sign-ups and says so when it is busy', () => {
    const s = loadScript();
    s.post(signup());
    expect(s.locks).toEqual(['doc']);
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

  it('uses the script lock and refuses to run twice at once', () => {
    const s = setup({}, three);
    blast(s);
    expect(s.locks).toEqual(['script']);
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
    const contact = fs.readFileSync('src/components/Contact.jsx', 'utf8');
    const block = contact.slice(contact.indexOf("formType: 'contact'"), contact.indexOf('}),', contact.indexOf("formType: 'contact'")));
    for (const key of [...block.matchAll(/^\s*(\w+):/gm)].map(m => m[1])) expect(CODE.includes(key === 'formType' ? 'formType' : `body.${key}`), key).toBe(true);
  });
  it('documents the columns it really writes', () => {
    const s = loadScript();
    expect(s.sandbox.SIGNUP_COLUMNS).toHaveLength(23);
    expect(s.sandbox.SIGNUP_COLUMNS).not.toContain('Continuing 2027'); // no year baked into a column name
    expect(s.sandbox.SIGNUP_COLUMNS.at(-1)).toBe('Membership Year');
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
    expect(s.sheets['Form responses 1'].rows.at(-1).at(-1)).toBe('2026');
  });
});

describe('event email consent', () => {
  const optIn = s => s.sheets['Form responses 1'].rows.at(-1)[s.sandbox.SIGNUP_COLUMNS.indexOf('Promo Opt-In')];
  const open = (s, url) => s.sandbox.doGet({ parameter: Object.fromEntries(new URL(url).searchParams) });
  const linkIn = (mail, action) => mail.body.match(new RegExp(`https://\\S+a=${action}\\S+`))[0];

  it('stays Pending, and gets no blast, until the emailed link is used', () => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' });
    s.post(signup({ promoOptIn: 'Yes' }));
    expect(optIn(s)).toBe('Pending');
    expect(s.sandbox.getOptedInMembers()).toEqual([]);
    const link = linkIn(s.sent[0], 'confirm');
    open(s, link);                                   // a mail scanner opening the link changes nothing
    expect(optIn(s)).toBe('Pending');
    open(s, link + '&go=1');
    expect(optIn(s)).toBe('Yes');
    expect(s.sandbox.getOptedInMembers().map(p => p.email)).toEqual(['test@example.com']);
  });

  it('unsubscribe links work, and a forged one does nothing', () => {
    const s = loadScript();
    s.post(signup({ promoOptIn: 'Yes' }));
    open(s, linkIn(s.sent[0], 'confirm') + '&go=1');
    const forged = linkIn(s.sent[0], 'unsubscribe').replace(/s=\w+/, 's=deadbeef');
    open(s, forged + '&go=1');
    expect(optIn(s)).toBe('Yes');
    open(s, linkIn(s.sent[0], 'unsubscribe') + '&go=1');
    expect(optIn(s)).toBe('No');
    expect(s.sandbox.getOptedInMembers()).toEqual([]);
  });

  it('builds links to the same script the website posts to', () => {
    expect(loadScript().sandbox.WEB_APP_URL).toBe(SITE.sheetsUrl);
  });
});

describe('long blasts', () => {
  const people = n => Array.from({ length: n }, (_, i) => [`P${i}`, `person${i}@example.com`, 'Yes']);
  const setup = (opts, who) => {
    const s = loadScript({ NOTIFY_TOKEN: 'right' }, opts);
    s.sandbox.SpreadsheetApp.getActive().insertSheet('Form responses 1').rows.push(['First Name', 'Email', 'Promo Opt-In'], ...who);
    return s;
  };
  const blast = s => s.post({ action: 'notify', token: 'right', event: { id: 'e1', title: 'Big' } });

  it('never puts the whole list in one cell, and resumes where it stopped', () => {
    const opts = { quota: 25 };
    const s = setup(opts, people(2000));
    expect(blast(s)).toMatchObject({ status: 'partial', sentThisRun: 20, remaining: 1980, total: 2000 });
    const cells = Object.values(s.sheets).flatMap(sh => sh.rows.flat()).filter(c => typeof c === 'string');
    expect(Math.max(...cells.map(c => c.length))).toBeLessThan(50000);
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
  const paid = (over = {}) => ({ ...goodPayment(), created: 1000, latest_charge: { billing_details: { name: 'Test User', email: 'test@example.com' } }, ...over });
  const col = (s, name) => s.sheets['Form responses 1'].rows.at(-1)[s.sandbox.SIGNUP_COLUMNS.indexOf(name)];

  it('adds a row for a payment that never signed up, once, and fills it in if the details arrive', () => {
    const opts = { list: [paid()], stripe: goodPayment() };
    const s = loadScript(key, opts);
    s.sandbox.reconcilePayments();
    s.sandbox.reconcilePayments();
    expect(s.sheets['Form responses 1'].rows).toHaveLength(2);
    expect(col(s, 'Payment Status')).toBe('Paid (recovered)');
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

describe('helpers', () => {
  const { sandbox } = loadScript();
  it('cell() only prefixes dangerous starts', () => {
    expect(sandbox.cell('=A1')).toBe("'=A1"); expect(sandbox.cell('hello')).toBe('hello'); expect(sandbox.cell('')).toBe('');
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
