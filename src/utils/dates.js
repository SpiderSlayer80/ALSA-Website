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
