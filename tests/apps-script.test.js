// The real apps-script.gs, run in a Node sandbox with stand-ins for Google's services (Sheets, Mail,
// Properties). Nothing is sent and no sheet is touched; this checks what the script WOULD do with a
// sign-up, a contact message or a blast request, and that it agrees with what the website sends.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import { EMPTY_FORM, UOA, buildSignupPayload } from '../src/utils/joinForm.js';

const CODE = fs.readFileSync('apps-script.gs', 'utf8');

function loadScript(props = {}) {
  const sheets = {};
  const sent = [];
  const formatCalls = [];
  const makeSheet = () => ({
    rows: [],
    appendRow(r) { this.rows.push(r); },
    getRange() { return { setValues: () => ({ setFontWeight() {} }), setFontWeight() {} }; },
    setFrozenRows() {},
    getDataRange() { return { getValues: () => this.rows }; },
  });
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet()) };
  const sandbox = {
    SpreadsheetApp: { getActive: () => ss },
    MailApp: { sendEmail: o => sent.push(o), getRemainingDailyQuota: () => 100 },
    Utilities: { formatDate: (...a) => { formatCalls.push(a); return '2026-06-05 15:04:05'; } },
    ContentService: { createTextOutput: text => ({ text, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] }) },
    Logger: { log() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(CODE, sandbox);
  const post = body => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  return { sandbox, sheets, sent, formatCalls, post };
}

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

describe('the script and the website agree', () => {
  it('reads every field the Join form sends', () => {
    const read = new Set([...CODE.matchAll(/body\.(\w+)/g)].map(m => m[1]));
    const sent = Object.keys(signup());
    for (const key of [...sent, 'paymentStatus', 'stripePaymentIntentId']) expect(read.has(key), key).toBe(true);
  });
  it('reads every field the contact form sends', () => {
    const contact = fs.readFileSync('src/components/Contact.jsx', 'utf8');
    const block = contact.slice(contact.indexOf("formType: 'contact'"), contact.indexOf('}),', contact.indexOf("formType: 'contact'")));
    for (const key of [...block.matchAll(/^\s*(\w+):/gm)].map(m => m[1])) expect(CODE.includes(key === 'formType' ? 'formType' : `body.${key}`), key).toBe(true);
  });
  it('documents the columns it really writes', () => {
    const s = loadScript();
    expect(s.sandbox.SIGNUP_COLUMNS).toHaveLength(22);
    expect(s.sandbox.SIGNUP_COLUMNS.at(-1)).toBe('Graduation Year');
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
