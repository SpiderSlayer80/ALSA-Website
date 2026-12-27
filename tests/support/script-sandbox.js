// The real apps-script.gs in a Node sandbox, with stand-ins for Google's services (Sheets, Mail, Properties)
// and for the script's own requests to Stripe. Nothing is sent and no real sheet is touched.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

export const CODE = fs.readFileSync('apps-script.gs', 'utf8');

export const NOW = Date.UTC(2026, 5, 5, 3, 4, 5);   // 2026-06-05 15:04:05 in New Zealand
export const MINUTE = 60000;

// A Google Sheet, as strict as the real one: a fixed grid that getRange may not leave, a leading apostrophe
// that is not part of the value, and number-like text that comes back as a number. `rows` is what was written.
export function makeSheet(maxRows = 1000, maxColumns = 26) {
  const blank = row => !row || row.every(x => x === '' || x === undefined);
  const read = x => {
    if (typeof x !== 'string') return x ?? '';
    if (x.startsWith("'")) return x.slice(1);
    return /^\d+(\.\d+)?$/.test(x) ? Number(x) : x;
  };
  const sheet = {
    rows: [], maxRows, maxColumns,
    getMaxRows: () => sheet.maxRows,
    getMaxColumns: () => sheet.maxColumns,
    insertRowsAfter(_after, n) { sheet.maxRows += n; },
    insertColumnsAfter(_after, n) { sheet.maxColumns += n; },
    getLastRow() { let n = sheet.rows.length; while (n && blank(sheet.rows[n - 1])) n--; return n; },
    appendRow(r) {
      const at = sheet.getLastRow();
      sheet.rows[at] = [...r];
      sheet.maxRows = Math.max(sheet.maxRows, at + 1);
      sheet.maxColumns = Math.max(sheet.maxColumns, r.length);
    },
    getRange(r, c, h = 1, w = 1) {
      if (r < 1 || c < 1 || h < 1 || w < 1 || r + h - 1 > sheet.maxRows || c + w - 1 > sheet.maxColumns) {
        throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
      }
      const each = fn => { for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) fn(i, j); };
      const put = (i, j, x) => { (sheet.rows[r - 1 + i] ||= [])[c - 1 + j] = x; };
      const range = {
        setValues(v) {
          if (v.length !== h || v.some(row => row.length !== w)) throw new Error('The data does not match the range.');
          each((i, j) => put(i, j, v[i][j])); return range;
        },
        setValue(x) { each((i, j) => put(i, j, x)); return range; },
        getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_x, j) => read(sheet.rows[r - 1 + i]?.[c - 1 + j]))),
        getValue: () => range.getValues()[0][0],
        clearContent() { each((i, j) => put(i, j, '')); sheet.rows.length = sheet.getLastRow(); return range; },
        setFontWeight() { return range; },
      };
      return range;
    },
    setFrozenRows() {},
    getDataRange() { return sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), Math.max(1, ...sheet.rows.map(x => x?.length ?? 0))); },
    deleteRows(start, n) {
      if (n >= sheet.maxRows - 1) throw new Error('Sorry, it is not possible to delete all non-frozen rows.');
      sheet.rows.splice(start - 1, n); sheet.maxRows -= n;
    },
  };
  return sheet;
}

// `stripe` decides what the pretend Stripe answers: a payment object, an HTTP status number, 'down', or a
// function from payment id to one of those. `quota` falls as mail is sent; `failFor` lists addresses that bounce;
// `onSend` runs before each email. `opts` can be changed while a test runs, and `s.clock.now` moves time.
export function loadScript(startProps = {}, opts = {}) {
  const props = { ...startProps };   // a copy: the script writes to its properties
  const sheets = {};
  const sent = [];
  const formatCalls = [];
  const locks = [];
  const held = new Set();
  const fetched = [];
  const triggers = [];
  const cacheStore = new Map();
  const clock = { now: opts.now ?? NOW };
  const counts = { flush: 0 };
  opts.quota ??= 100;
  class FakeDate extends Date {
    constructor(...a) { super(...(a.length ? a : [clock.now])); }
    static now() { return clock.now; }
  }
  const ss = { getId: () => 'sheet-id', getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet()) };
  const lock = kind => ({
    tryLock() {
      locks.push(kind);
      if (opts.lockBusy === true || opts.lockBusy === kind || held.has(kind)) return false;
      held.add(kind); return true;
    },
    releaseLock() { held.delete(kind); },
  });
  const sandbox = {
    Date: FakeDate,
    SpreadsheetApp: {
      getActive: () => (opts.noActive ? null : ss),
      openById: id => { if (id !== 'sheet-id') throw new Error('No such spreadsheet'); return ss; },
      flush() { counts.flush++; },
    },
    MailApp: {
      sendEmail: o => {
        opts.onSend?.(o);
        if (opts.quota <= 0) throw new Error('Service invoked too many times for one day: email.');
        if (opts.failFor && opts.failFor.includes(o.to)) throw new Error('Invalid email: ' + o.to);
        opts.quota--; sent.push({ ...o, locksHeld: [...held] });
      },
      getRemainingDailyQuota: () => opts.quota,
    },
    Utilities: {
      formatDate: (date, zone, pattern) => {
        formatCalls.push([date, zone, pattern]);
        const part = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
          timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
        }).formatToParts(date).map(x => [x.type, x.value]));
        const known = {
          'yyyy-MM-dd HH:mm:ss': `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}:${part.second}`,
          yyyy: part.year, H: String(Number(part.hour)),
        };
        if (!(pattern in known)) throw new Error('Teach the sandbox this date pattern: ' + pattern);
        return known[pattern];
      },
      getUuid: () => crypto.randomUUID(),
      computeHmacSha256Signature: (value, key) => [...crypto.createHmac('sha256', key).update(value).digest()].map(b => (b > 127 ? b - 256 : b)),
    },
    HtmlService: { createHtmlOutput: html => ({ html, setTitle() { return this; }, addMetaTag() { return this; } }) },
    ContentService: { createTextOutput: text => ({ text, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); } }) },
    LockService: { getDocumentLock: () => null, getScriptLock: () => lock('script'), getUserLock: () => lock('user') },
    CacheService: {
      getScriptCache: () => ({
        get: k => { const hit = cacheStore.get(k); return hit && hit.until > clock.now ? hit.value : null; },
        put: (k, value, seconds) => { cacheStore.set(k, { value, until: clock.now + seconds * 1000 }); },
        remove: k => { cacheStore.delete(k); },
      }),
    },
    UrlFetchApp: {
      fetch: url => {
        fetched.push(url);
        if (/[[\]]/.test(url)) throw new Error('Invalid argument: ' + url);
        if (opts.list && url.includes('/payment_intents?')) {
          return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ data: opts.list, has_more: false }) };
        }
        const answer = typeof opts.stripe === 'function' ? opts.stripe(url.split('/').pop()) : opts.stripe;
        if (answer === 'down') throw new Error('DNS failure');
        const code = typeof answer === 'number' ? answer : answer ? 200 : 404;
        return { getResponseCode: () => code, getContentText: () => JSON.stringify(answer && typeof answer === 'object' ? answer : {}) };
      },
    },
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      deleteTrigger: t => { triggers.splice(triggers.indexOf(t), 1); },
      newTrigger: name => {
        const trigger = { name, getHandlerFunction: () => name };
        const step = key => v => { trigger[key] = v; return builder; };
        const builder = { timeBased: () => builder, at: step('at'), everyDays: step('everyDays'), atHour: step('atHour'), everyHours: step('everyHours'), create() { triggers.push(trigger); return trigger; } };
        return builder;
      },
    },
    Logger: { log() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(CODE, sandbox);
  const post = body => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  const members = () => sheets['Form responses 1']?.rows.slice(1) ?? [];
  const col = (name, row = members().at(-1)) => row?.[sandbox.SIGNUP_COLUMNS.indexOf(name)];
  return { sandbox, sheets, sent, formatCalls, locks, fetched, triggers, props, opts, clock, counts, post, members, col };
}
