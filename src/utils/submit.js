// Sending the Join and Contact forms to the Apps Script, and knowing whether they arrived.
//
// The body goes as text/plain on purpose: that keeps it a "simple" request, so the browser can read the
// script's answer (Apps Script cannot answer a CORS preflight). The script parses it as JSON either way.
//
// Sign-ups that did not get through are kept on this device, in a list, and sent again on the next visit.

export const PENDING_KEY = 'alsaPendingSignup';
const PENDING_DAYS = 7;
const MAX_REFUSALS = 3;   // a paid sign-up the script refuses is tried on this many later visits
const TIMEOUT_MS = 45000; // the script can wait 30s for its lock

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// This browser's localStorage. If it is blocked or full, a stand-in that lasts until the page is closed, so
// pressing Pay again on the same page still finds the earlier payment.
let standIn = null;
export function deviceStorage() {
  if (standIn) return standIn;
  try {
    window.localStorage.setItem('alsaTest', '1');
    window.localStorage.removeItem('alsaTest');
    return window.localStorage;
  } catch {
    const items = new Map();
    standIn = { getItem: k => items.get(k) ?? null, setItem: (k, v) => items.set(k, v), removeItem: k => items.delete(k) };
    return standIn;
  }
}

// Returns { status: 'saved' }
//       | { status: 'refused', error }  the script said no: sending the same thing again will not help
//       | { status: 'unknown', error }  busy or unreachable: it may be worth sending again
// `retryNetwork` is only safe for requests the script can recognise as repeats (sign-ups carry a submissionId).
export async function postToScript(url, payload, { fetchImpl = fetch, tries = 3, retryNetwork = false, wait = pause } = {}) {
  let error = '';
  for (let attempt = 1; attempt <= tries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let canRetry = retryNetwork;
    try {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const body = await res.json();
      if (body?.ok) return { status: 'saved' };
      error = body?.error || '';
      if (!body?.retry) return { status: 'refused', error };
      canRetry = true;
    } catch {
      error = '';
    } finally {
      clearTimeout(timer);
    }
    if (!canRetry || attempt === tries) break;
    await wait(1500 * attempt);
  }
  return { status: 'unknown', error };
}

// ── Sign-ups waiting to be sent: [{ payload, savedAt, refusals }] ──
const entryId = entry => entry.payload.submissionId || String(entry.savedAt);

function readPending(storage, now) {
  let saved = null;
  try { saved = JSON.parse(storage.getItem(PENDING_KEY) || 'null'); } catch { /* unreadable */ }
  const list = Array.isArray(saved) ? saved : [saved]; // earlier versions of the site kept a single sign-up, not a list
  return list.filter(entry => entry?.payload && now - entry.savedAt <= PENDING_DAYS * 86400000);
}

function writePending(list, storage) {
  try {
    if (list.length) storage.setItem(PENDING_KEY, JSON.stringify(list));
    else storage.removeItem(PENDING_KEY);
  } catch { /* storage blocked */ }
}

// Keeps a sign-up on this device. It replaces an earlier copy of the same sign-up or of the same payment.
export function keepPending(payload, storage = deviceStorage(), now = Date.now()) {
  const isSame = ({ payload: old }) =>
    (payload.submissionId && old.submissionId === payload.submissionId) ||
    (payload.stripePaymentIntentId && old.stripePaymentIntentId === payload.stripePaymentIntentId);
  const others = readPending(storage, now).filter(entry => !isSame(entry));
  writePending([...others, { payload, savedAt: now, refusals: 0 }], storage);
}

// Removes one sign-up (its submissionId) and leaves the others.
export function clearPending(id, storage = deviceStorage(), now = Date.now()) {
  writePending(readPending(storage, now).filter(entry => entryId(entry) !== id), storage);
}

// The script said no. Somebody who paid is kept for a few more visits; anything else is dropped.
function noteRefusal(sent, storage, now) {
  const list = readPending(storage, now);
  const entry = list.find(e => entryId(e) === entryId(sent));
  // Another tab may have confirmed the payment while this copy was being sent: that newer copy stays.
  if (!entry || entry.payload.unconfirmed !== sent.payload.unconfirmed) return;
  entry.refusals = (entry.refusals || 0) + 1;
  const isPaid = entry.payload.stripePaymentIntentId && !entry.payload.unconfirmed;
  if (isPaid && entry.refusals < MAX_REFUSALS) writePending(list, storage);
  else clearPending(entryId(entry), storage, now);
}

// Sends the sign-ups left over from earlier visits. Resolves true if any of them got through this time.
export async function resendPending(url, { storage = deviceStorage(), now = Date.now(), ...options } = {}) {
  const waiting = readPending(storage, now);
  writePending(waiting, storage); // drops the expired ones
  let anySaved = false;
  for (const id of waiting.map(entryId)) {
    // Storage is read again each time, because the form or another tab may have changed it meanwhile.
    const entry = readPending(storage, now).find(e => entryId(e) === id);
    if (!entry) continue;
    const result = await postToScript(url, entry.payload, { retryNetwork: true, ...options });
    if (result.status === 'saved') { clearPending(id, storage, now); anySaved = true; }
    if (result.status === 'refused') noteRefusal(entry, storage, now);
  }
  return anySaved;
}
