// What is on, worked out from today's date. Kept apart from the components so it can be tested.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// A day that exists, as YYYY-MM-DD. Some browsers read 31 April as 1 May, so the date has to come back the same.
export const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const isOn = event => event && isDate(event.dateISO) && !event.hidden;

// Upcoming events, soonest first. Events without a valid date are skipped, and `hidden` is honoured.
export function upcomingEvents(events, today) {
  return events
    .filter(e => isOn(e) && e.dateISO >= today)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
}

// Is this event the same thing as that stop on the year line? They are matched by the longer words in the
// stop's name, so "Futsal Tournament 2027" belongs to "Futsal".
const longWords = name => name.toLowerCase().match(/[a-z]{5,}/g) || [];
const belongsTo = (event, stop) => longWords(stop.name).some(word => event.title.toLowerCase().includes(word));

// Every ticket on the page, soonest first. The first one is the big ticket and the button in the hero.
//   - an event with a date gets a ticket with its day, time and place, and replaces the matching stop
//   - the other stops only say their month. One that is over for this year moves on to next year
export function tickets(events, stops, today) {
  const [year, month] = today.split('-').map(Number);
  const taken = new Set();

  const dated = upcomingEvents(events, today).map(event => {
    const stop = stops.find(s => !taken.has(s) && belongsTo(event, s));
    if (stop) taken.add(stop);
    const [y, m, d] = event.dateISO.split('-').map(Number);
    const when = `${d} ${MONTHS[m - 1]}`;
    return {
      id: event.id,
      order: (y - year) * 12 + (m - month) + d / 32,
      month: MONTHS[m - 1],
      day: d,
      weekday: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
      when,
      short: `${d} ${MONTHS[m - 1].slice(0, 3)}`,
      name: stop ? stop.name : event.title,
      at: stop ? stop.at : event.title,
      text: event.description,
      photo: event.photo || stop?.photo,
      bigPhoto: event.photo || stop?.bigPhoto || stop?.photo,
      crop: event.photo ? undefined : stop?.crop,
      event,
    };
  });

  const undated = stops.filter(stop => !taken.has(stop)).map(stop => {
    const over = events.some(e => isOn(e) && e.dateISO < today && e.dateISO.startsWith(`${year}-`) && belongsTo(e, stop));
    const later = stop.month > month || (stop.month === month && !over);
    return {
      id: `month-${stop.month}`,
      order: stop.month - month + (later ? 0 : 12) + 1,
      month: stop.when,
      day: null,
      when: stop.when,
      short: stop.when,
      name: stop.name,
      at: stop.at,
      text: stop.text,
      photo: stop.photo,
      bigPhoto: stop.bigPhoto || stop.photo,
      crop: stop.crop,
      event: null,
    };
  });

  return [...dated, ...undated].sort((a, b) => a.order - b.order);
}
