// Which events are still to come, soonest first (today counts). Used by the hero's ticket and the Events section.
// Events with `hidden: true` or without a date are left out.
import { todayISO } from './dates';

export function upcomingEvents(events, today = todayISO()) {
  return events
    .filter(e => !e.hidden && typeof e.dateISO === 'string' && e.dateISO >= today)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
}
