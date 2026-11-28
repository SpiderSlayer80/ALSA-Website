// Hero — the first screen. A left-aligned headline on the maroon field, the greeting in the three
// languages the club speaks, and two real photographs pinned like the club's own scrapbook posters.
// The "ticket" shows the next event from EVENTS and falls back honestly when there is none.
import { useEffect, useRef } from 'react';
import { SITE, EVENTS } from '../data/site';
import { todayISO, splitShortDate } from '../utils/dates';
import lionFace from '../Logos/logo lion face.png?w=140';
import photoCrowd from '../Photos/20250313_131748.jpg?w=1100';
import photoSign from '../Photos/Post.jpg?w=640';
import { ArrowRightIcon } from './icons';

export default function Hero() {
  const ref = useRef(null);
  useEffect(() => {
    // one short entrance, on the first frame after mount
    const id = requestAnimationFrame(() => ref.current && ref.current.classList.add('visible'));
    return () => cancelAnimationFrame(id);
  }, []);

  const today = todayISO();
  const nextEvent = [...EVENTS]
    .filter(e => !e.hidden && typeof e.dateISO === 'string' && e.dateISO >= today)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO))[0] || null;
  const { day, month } = nextEvent ? splitShortDate(nextEvent.date) : { day: '', month: '' };

  return (
    <section id="home" className="hero t-blue" ref={ref}>
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="hero-hello" data-r style={{ '--i': 0 }}>
            <span lang="si">ආයුබෝවන්</span>
            <span lang="ta">வணக்கம்</span>
            <span lang="en">Welcome</span>
          </p>
          <h1 data-r style={{ '--i': 1 }}>A home <em>away from</em> home.</h1>
          <p className="hero-desc" data-r style={{ '--i': 2 }}>{SITE.description}</p>
          <div className="hero-actions" data-r style={{ '--i': 3 }}>
            <a href="#join" className="btn btn-gold">Join ALSA <ArrowRightIcon /></a>
            <a href="#events" className="btn btn-ghost">See what's on</a>
          </div>

          <a
            data-r
            style={{ '--i': 4 }}
            href={nextEvent ? '#events' : SITE.instagram}
            {...(nextEvent ? {} : { target: '_blank', rel: 'noreferrer' })}
            className="hero-ticket"
          >
            {nextEvent ? (
              <span className="ht-date">
                <span className="ht-day">{day}</span>
                <span className="ht-month">{month}</span>
              </span>
            ) : (
              <span className="ht-date ht-date-lion"><img src={lionFace} alt="" /></span>
            )}
            <span className="ht-divider" aria-hidden="true" />
            <span className="ht-body">
              <span className="ht-eyebrow">{nextEvent ? 'Up next' : 'Between events'}</span>
              <span className="ht-title">{nextEvent ? nextEvent.title : 'Next event to be announced'}</span>
              <span className="ht-meta">
                {nextEvent ? `${nextEvent.time} · ${nextEvent.location}` : `Follow ${SITE.instagramHandle} to be first to hear`}
              </span>
            </span>
            <span className="ht-arrow" aria-hidden="true"><ArrowRightIcon size={22} /></span>
          </a>
        </div>

        <div className="hero-photos" data-r style={{ '--i': 2 }}>
          <figure className="hp hp-a">
            <img src={photoCrowd} alt="ALSA members chatting under a maroon and gold bandstand" decoding="async" fetchpriority="high" />
          </figure>
          <figure className="hp hp-b">
            <img src={photoSign} alt="An ALSA member holding the ALSA sign in front of the bandstand" decoding="async" loading="lazy" />
          </figure>
        </div>
      </div>
    </section>
  );
}
