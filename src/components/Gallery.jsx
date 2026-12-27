// Photos: pick a year, and every event of that year is in view at once, each with its photo. A photo opens the event's
// album in a new tab. The events are GALLERY_EVENTS in src/data/site.js.
import { useState } from 'react';
import { GALLERY_EVENTS } from '../data/site';
import { AlbumIcon } from './icons';
import Photo from './Photo';

const yearOf = event => event.date.slice(-4);
const YEARS = [...new Set(GALLERY_EVENTS.map(yearOf))];

// The year is on the button already, so nothing repeats it, and "&" is written out.
const withoutYear = text => text.replace(/ \d{4}$/, '').replace('&', 'and');

// An odd number of events gets one big photo, the one marked `lead` in the data or else the newest, so that every row
// comes out full. `across` is how many columns that takes on a laptop, `under` how many go under the big one on a tablet.
function arrange(year) {
  const events = GALLERY_EVENTS.filter(event => yearOf(event) === year);
  const count = events.length;
  if (count % 2 === 0) {
    const rows = count > 4 ? 2 : 1;
    return { events, rows, across: count / rows, under: count === 6 ? 3 : 2 };
  }
  const lead = events.find(event => event.lead) ?? events[0];
  const rest = events.filter(event => event !== lead);
  return {
    events: [lead, ...rest],
    lead,
    rows: rest.length ? 2 : 1,
    across: 2 + rest.length / 2,
    under: rest.length % 3 ? Math.min(4, rest.length) : 3,
  };
}

function Event({ event: { title, date, albumUrl, photo, x, y }, lead }) {
  const picture = (
    <>
      <span className="shot"><Photo name={photo} x={x} y={y} sizes={lead ? '46vw' : '23vw'} phone={lead ? 92 : 46} /></span>
      <span className="cap"><b>{withoutYear(title)}</b> <span>{withoutYear(date)}</span></span>
    </>
  );
  return (
    <li className={lead ? 'lead' : undefined}>
      {albumUrl ? (
        <a href={albumUrl} target="_blank" rel="noreferrer">
          {picture}
          <AlbumIcon size={20} />
          <span className="vh">, photo album, opens in a new tab</span>
        </a>
      ) : <div>{picture}</div>}
    </li>
  );
}

export default function Gallery() {
  const [year, setYear] = useState(YEARS[0]);
  const [picked, setPicked] = useState(false);
  const { events, lead, across, under, rows } = arrange(year);

  return (
    <section className="photos" id="gallery" aria-labelledby="gallery-title">
      <div className="top">
        <h2 id="gallery-title">Photos</h2>
        <div className="years" role="group" aria-label="Pick a year">
          {YEARS.map(option => (
            <button
              key={option}
              className="pick"
              type="button"
              aria-pressed={option === year}
              onClick={() => {
                setYear(option);
                setPicked(true);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <ul
        key={year}
        className={picked ? 'fresh' : undefined}
        style={{ '--across': across, '--under': under, '--rows': rows }}
        aria-label={`Events in ${year}`}
      >
        {events.map(event => <Event key={event.title} event={event} lead={event === lead} />)}
      </ul>
    </section>
  );
}
