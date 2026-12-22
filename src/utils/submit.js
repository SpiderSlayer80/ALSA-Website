// Sending the Join and Contact forms to the Apps Script, and knowing whether they arrived.
//
// The body goes as text/plain on purpose: that keeps it a "simple" request, so the browser can read the
// script's answer (Apps Script cannot answer a CORS preflight). The script parses it as JSON either way.
//
// A sign-up that did not get through is kept on this device and sent again on the next visit.

export const PENDING_KEY = 'alsaPendingSignup';
const PENDING_DAYS = 7;
const TIMEOUT_MS = 45000; // the script can wait 30s for its lock

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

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

export function keepPending(payload, storage = window.localStorage, now = Date.now()) {
  try { storage.setItem(PENDING_KEY, JSON.stringify({ payload, savedAt: now })); } catch { /* storage blocked */ }
}

export function clearPending(storage = window.localStorage) {
  try { storage.removeItem(PENDING_KEY); } catch { /* ignore */ }
}

// Sends a sign-up left over from an earlier visit. Resolves true only if it got through this time.
export async function resendPending(url, { storage = window.localStorage, now = Date.now(), ...options } = {}) {
  let pending = null;
  try { pending = JSON.parse(storage.getItem(PENDING_KEY) || 'null'); } catch { /* unreadable */ }
  if (!pending?.payload || now - pending.savedAt > PENDING_DAYS * 86400000) {
    clearPending(storage);
    return false;
  }
  const result = await postToScript(url, pending.payload, { retryNetwork: true, ...options });
  if (result.status !== 'unknown') clearPending(storage);
  return result.status === 'saved';
}
