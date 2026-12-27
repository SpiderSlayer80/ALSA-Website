// Coming up: the next event as one big ticket, and the rest of the year as a strip of tickets still joined at the
// perforations. The words and crops come from src/data/tickets.js; the tearing and the hanging live in src/behaviours/events.js.
import { Fragment, useState } from 'react';
import { NEXT, TICKETS } from '../data/tickets';
import { SITE } from '../data/site';
import { motion } from '../utils/motion';
import useBehaviour from '../hooks/useBehaviour';
import start from '../behaviours/events';
import Photo from './Photo';

// Posters are the files in src/event posters/. An event names its own in site.js.
const posters = import.meta.glob('../event posters/*.{jpg,jpeg,png,webp}', { eager: true, query: '?w=1200', import: 'default' });

// How wide each month is in the heading font, in ems. A ticket is as wide as its month needs.
const MONTH_EMS = {
  January: 3.36, February: 3.88, March: 2.71, April: 2.11, May: 1.8, June: 2, July: 1.72, August: 3.13,
  September: 4.83, October: 3.53, November: 4.56, December: 4.44,
};

// The same for what is printed on a ticket: "March", or "19 March" when there is a date.
const whenEms = ({ day, month }) => MONTH_EMS[month] + (day ? 0.27 + String(day).length * 0.56 : 0);

// Splits a title over two lines, broken where the two lines come out closest in length: "Meet and Greet".
function splitTitle(name) {
  const words = name.split(' ');
  if (name.length < 10 || words.length < 2) return [name];
  const breaks = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return breaks.sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0];
}

// Cuts text into sentences, so a line break falls between sentences first. Each sentence is its own span.
function sentences(text) {
  const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 ? ' ' : null}
      <span>{part.trim()}</span>
    </Fragment>
  ));
}

// The crop strings from the data ("x y zoom", zoom optional) become the --big, --long, --tall and --phone custom properties.
function cropStyle(crop) {
  if (!crop) return {};
  const style = {};
  for (const key of ['big', 'long', 'tall', 'phone'].filter(key => crop[key])) {
    const [x, y, zoom = '1'] = crop[key].split(' ');
    style[`--${key}`] = `${x} ${y}`;
    style[`--${key}-z`] = zoom;
  }
  return style;
}

// The picture on a ticket, cropped the way the data says. Nothing is drawn when the ticket has no photo.
function Picture({ name, crop, sizes, phone }) {
  if (!name) return null;
  return <div className="pic" style={cropStyle(crop)}><Photo name={name} sizes={sizes} phone={phone} /></div>;
}

// Does the ticket of this event have links on it? A small ticket has no room for the poster.
const hasLinks = (event, onSmall) => Boolean(event && (event.eventbriteUrl || (!onSmall && posters[`../event posters/${event.poster}`])));
const mainClass = linked => (linked ? 'piece main linked' : 'piece main');

// What an event with a date adds to its ticket: where it is, the prices, and the links. They lie on top of the button
// that tears the ticket, so they can be pressed.
function Details({ event, onSmall = false }) {
  const { location, tickets: prices = [], eventbriteUrl, poster, title } = event;
  const picture = posters[`../event posters/${poster}`];
  const away = <span className="vh"> for {title}, opens in a new tab</span>;
  return (
    <>
      {location && <p className="spot">{location}</p>}
      {prices.length > 0 && !onSmall && (
        <p className="spot">{prices.map(({ name, price, note }) => `${name} ${price ? `$${price}` : note}`).join(', ')}</p>
      )}
      {hasLinks(event, onSmall) && (
        <p className="go">
          {eventbriteUrl && (
            <a className={onSmall ? 'pen' : 'btn'} href={eventbriteUrl} target="_blank" rel="noreferrer">Get tickets{away}</a>
          )}
          {picture && !onSmall && <a className="pen lit" href={picture} target="_blank" rel="noreferrer">See the poster{away}</a>}
        </p>
      )}
    </>
  );
}

// The part of a ticket that is cut away. It is one piece of card with its own cut side.
function Stub({ children }) {
  return (
    <div className="piece stub" data-slop-allow="nested-cards">
      <div className="face" data-slop-allow="nested-cards">{children}</div>
    </div>
  );
}

// The button that covers the whole ticket. A tap tears the stub off, another tap puts it back.
function Tear({ when, torn, onChange }) {
  const press = event => {
    if (!torn && motion.on && event.nativeEvent.pointerType === 'touch') navigator.vibrate?.(12);
    onChange(!torn);
  };
  return <button className="tear" type="button" aria-pressed={torn} aria-label={`Tear the ${when} ticket`} onClick={press} />;
}

// The big ticket for the next event. Its stub says the month, or the day, the date and the time once they are known.
function BigTicket({ ticket }) {
  const [torn, setTorn] = useState(false);
  const { name, text, when, day, month, weekday, event } = ticket;
  const lines = splitTitle(name);
  return (
    <article className={`tix star${event ? ' dated' : ''}${torn ? ' torn' : ''}`} data-slop-allow="nested-cards">
      <div className={mainClass(hasLinks(event))} data-slop-allow="nested-cards">
        <div className="face" data-slop-allow="nested-cards">
          <Picture name={ticket.bigPhoto} crop={ticket.crop} sizes="50vw" phone={92} />
          <div className="say">
            <div className="fit" style={{ '--em': Math.max(...lines.map(line => line.length)) * 0.53 }}>
              <h3>{lines.map(line => <span key={line}>{line} </span>)}</h3>
              <p>{sentences(text)}</p>
              {event && <Details event={event} />}
            </div>
          </div>
        </div>
      </div>
      <Stub>
        {event ? (
          <p className="date" style={{ '--em': MONTH_EMS[month] }}>
            <span>{weekday}</span> <b>{day}</b> <b className="of">{month}</b> <span>{event.time}</span>
          </p>
        ) : (
          <p className={/[gjpqy]/.test(when) ? 'month tail' : 'month'} style={{ '--em': whenEms(ticket) }}>{when}</p>
        )}
      </Stub>
      <Tear when={when} torn={torn} onChange={setTorn} />
    </article>
  );
}

// One small ticket in the strip. Its month and title are on the body, and its photo on the stub.
function SmallTicket({ ticket }) {
  const [torn, setTorn] = useState(false);
  const { name, text, when, event } = ticket;
  return (
    <li className={torn ? 'tix torn' : 'tix'} data-slop-allow="nested-cards" style={{ '--em': whenEms(ticket) }}>
      <div className={mainClass(hasLinks(event, true))} data-slop-allow="nested-cards">
        <div className="face" data-slop-allow="nested-cards">
          <div className="fit">
            <div className="month">{when}</div>
            <h3>{name}</h3>
            {event ? <><p>{event.time}</p><Details event={event} onSmall /></> : <p>{sentences(text)}</p>}
          </div>
        </div>
      </div>
      <Stub>
        <Picture name={ticket.photo} crop={ticket.crop} sizes="28vw" phone={72} />
      </Stub>
      <Tear when={when} torn={torn} onChange={setTorn} />
    </li>
  );
}

// "No dates yet" while that is true, and something else once a ticket has one.
const [rest, noDates, allDates] = [TICKETS.slice(1, 7), !TICKETS.some(t => t.event), TICKETS.every(t => t.event)];
const about = noDates ? 'No dates yet, just months.' : allDates ? 'Dates can still move.' : 'The rest are just months for now.';

export default function Events() {
  const ref = useBehaviour(start);
  return (
    <section className="soon" id="events" aria-labelledby="events-title" ref={ref}>
      <div className="wrap">
        <h2 id="events-title">Coming up</h2>
        <p className="note">
          <span>{about}</span> <span>We have assignments too.</span>{' '}
          <a className="pen" href={SITE.instagram} target="_blank" rel="noreferrer">
            Follow {SITE.instagramHandle} for dates and places<span className="vh">, opens in a new tab</span>
          </a>
        </p>
        <BigTicket ticket={NEXT} />
        <ol className="strip" style={{ '--rows': Math.ceil(rest.length / 2) }}>
          {rest.map(ticket => <SmallTicket key={ticket.id} ticket={ticket} />)}
        </ol>
      </div>
    </section>
  );
}
