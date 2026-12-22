import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { EVENTS, SITE } from '../data/site';
import { CalendarIcon, PinIcon, TicketIcon, InfoIcon, ArrowRightIcon } from './icons';
import { todayISO, splitShortDate } from '../utils/dates';
import nuPhoto from '../Photos/IMG_1861.JPG?w=900'; // ?w: resized WebP at build (vite.config.js)

// Load any image dropped into src/event posters/ as a static URL at build time.
const posters = import.meta.glob('../event posters/*', { eager: true, query: '?w=900', import: 'default' });
function getPoster(filename) {
  if (!filename) return null;
  return posters[`../event posters/${filename}`] ?? null;
}


const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.23, 1, 0.32, 1] } },
};

export default function Events() {
  const today = todayISO();

  // Every upcoming event is shown (not just the next one), soonest first. Events without a
  // valid date are skipped rather than crashing the page, and `hidden` is honoured in both lists.
  // The archive of past events lives in the Gallery section (with photos and albums), so this
  // section only shows what is coming up, or the empty state.
  const upcoming = useMemo(() => {
    const dated = EVENTS.filter(e => e && typeof e.dateISO === 'string' && !e.hidden);
    return [...dated]
      .sort((a, b) => a.dateISO.localeCompare(b.dateISO))
      .filter(e => e.dateISO >= today);
  }, [today]);

  return (
    <section id="events" className="events t-paper">

      <motion.div
        className="section-head"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2 className="sec-h">What's on</h2>
        <p className="section-sub">
          {upcoming.length > 0
            ? <>Dates, places and tickets. New events go up on Instagram first.</>
            : <>Nothing is on the calendar right now. The last few are in the <a className="inline-link" href="#gallery">gallery</a>.</>}
        </p>
      </motion.div>

      {upcoming.length > 0 ? (
        <div className="upcoming-stack">
          {upcoming.map(ev => (
            <UpcomingFeature key={ev.id ?? `${ev.dateISO}-${ev.title}`} event={ev} />
          ))}
        </div>
      ) : (
        <NoUpcomingCard />
      )}
    </section>
  );
}

function NoUpcomingCard() {
  return (
    <motion.div
      className="no-upcoming-card"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="nu-photo">
        <img loading="lazy" decoding="async"
          src={nuPhoto}
          alt="Students laughing during a string-and-bun game at an ALSA event"
          loading="lazy"
          decoding="async"
        />
      </div>

      <div className="nu-body">
        <h3 className="nu-title">The next one is being planned</h3>
        <p className="nu-sub">
          The {SITE.committeeYear} committee is working on it now. Dates go up on Instagram
          first, so following {SITE.instagramHandle} is the quickest way to hear.
        </p>

        <div className="nu-cta-row">
          <a
            href={SITE.instagram}
            target="_blank"
            rel="noreferrer"
            className="nu-cta nu-cta-primary"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
            </svg>
            Follow {SITE.instagramHandle}
          </a>
          <a href="#join" className="nu-cta nu-cta-ghost">
            Join ALSA <ArrowRightIcon />
          </a>
        </div>
      </div>
    </motion.div>
  );
}

const ticketPriceFormatter = new Intl.NumberFormat('en-NZ', {
  style: 'currency',
  currency: 'NZD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function UpcomingFeature({ event }) {
  const poster = getPoster(event.poster);
  const ticketed = !!event.eventbriteUrl;
  const tiers = Array.isArray(event.tickets) ? event.tickets : [];
  const [open, setOpen] = useState(false);

  const openTickets = () => {
    window.open(event.eventbriteUrl, '_blank', 'noopener,noreferrer');
  };

  const onPosterClick = () => {
    if (ticketed) {
      openTickets();
    } else {
      setOpen(v => !v);
    }
  };

  return (
    <motion.div
      className={`fe-card event-${event.color}`}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-80px' }}
    >
      <div className="fe-tagline">
        <span className="fe-dot" />
        <span>Coming up</span>
      </div>

      <div className="fe-grid">
        <button
          type="button"
          className={`fe-poster-wrap ${ticketed ? 'is-ticketed' : ''} ${open ? 'is-open' : ''}`}
          onClick={onPosterClick}
          aria-label={ticketed ? `Get tickets for ${event.title} on Eventbrite` : `${open ? 'Hide' : 'Show'} details for ${event.title}`}
        >
          {poster ? (
            <img loading="lazy" decoding="async" src={poster} alt={event.title} className="fe-poster" />
          ) : (
            <div className="fe-poster-placeholder">
              <span className="fpp-day">{splitShortDate(event.date).day}</span>
              <span className="fpp-month">{splitShortDate(event.date).month}</span>
            </div>
          )}

          {ticketed && (
            <div className="fe-hover-overlay">
              <div className="fe-hover-inner">
                <span className="fe-hover-icon"><TicketIcon size={36} /></span>
                <span className="fe-hover-text">Get tickets</span>
                <span className="fe-hover-sub">Opens Eventbrite</span>
              </div>
            </div>
          )}

          {!ticketed && (
            <div className="fe-hover-overlay fe-hover-info">
              <div className="fe-hover-inner">
                <span className="fe-hover-icon"><InfoIcon size={32} /></span>
                <span className="fe-hover-text">{open ? 'Hide details' : 'Show details'}</span>
              </div>
            </div>
          )}
        </button>

        <div className="fe-info">
          <span className="fe-tag">{event.tag}</span>
          <h3 className="fe-title">{event.title}</h3>

          <ul className="fe-meta">
            <li><span className="fe-meta-icon"><CalendarIcon size={15} /></span><span>{event.date} · {event.time}</span></li>
            <li><span className="fe-meta-icon"><PinIcon size={15} /></span><span>{event.location}</span></li>
            <li>
              <span className="fe-meta-icon"><TicketIcon size={15} /></span>
              <span>{ticketed ? 'Tickets on Eventbrite' : 'Free, no ticket needed'}</span>
            </li>
          </ul>

          <AnimatePresence initial={false}>
            {(open || ticketed) && event.description && (
              <motion.p
                key="desc"
                className="fe-desc"
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 18 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                {event.description}
              </motion.p>
            )}
          </AnimatePresence>

          {tiers.length > 0 && (
            <div className="fe-tickets" role="list" aria-label="Ticket options">
              <div className="fe-tickets-head">Ticket options</div>
              <ul className="fe-tickets-list">
                {tiers.map((tier, i) => (
                  <li key={`${tier.name}-${i}`} className="fe-ticket" role="listitem">
                    <span className="fe-ticket-name">{tier.name}</span>
                    <span className="fe-ticket-price">
                      {typeof tier.price === 'number'
                        ? ticketPriceFormatter.format(tier.price)
                        : tier.note || ''}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="fe-tickets-foot">You pay on Eventbrite.</p>
            </div>
          )}

          <div className="fe-cta-row">
            {ticketed ? (
              <a
                href={event.eventbriteUrl}
                className="fe-cta fe-cta-primary"
                target="_blank"
                rel="noreferrer"
              >
                <TicketIcon size={16} /> Get tickets
              </a>
            ) : (
              <button
                type="button"
                className="fe-cta fe-cta-ghost"
                onClick={() => setOpen(v => !v)}
              >
                {open ? 'Hide details' : 'Show details'}
              </button>
            )}
            <a href="#contact" className="fe-cta-link">Ask us about it <ArrowRightIcon /></a>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
