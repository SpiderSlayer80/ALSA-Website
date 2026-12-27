// Today's date as YYYY-MM-DD in the visitor's own timezone.
// Do not use `new Date().toISOString().slice(0, 10)` for this: toISOString() converts to UTC,
// which in New Zealand (UTC+12/+13) makes "today" one day behind, so an event dated yesterday
// would still show as upcoming.
export function todayISO() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// "19 MAR" -> { day: '19', month: 'MAR' }. Tolerates a missing or malformed date string.
export function splitShortDate(date) {
  const [day = '', month = ''] = String(date || '').trim().split(/\s+/);
  return { day, month };
}

// The last day of a Full membership bought now: "31 December 2026". It uses the New Zealand year, like the
// Apps Script, wherever the visitor's device is.
export function membershipEnds(now = new Date()) {
  return `31 December ${new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', year: 'numeric' }).format(now)}`;
}
