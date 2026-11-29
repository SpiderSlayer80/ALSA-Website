// Hero — "The Season": a pinned scroll story.
//
// The hero pins to the screen for about two screens of scrolling. Four columns of photographs from
// the current season drift past in opposite directions while a gold poster card in the middle changes
// its big words as you go (A home away from home → Meet people → Celebrate → Play → Come along).
// Story bars along the top of the card fill like Instagram stories. The card always keeps the way in
// (Join, what's on, the next event), so nobody has to scroll to act.
//
// Scrolling only writes one CSS variable (--p, 0 to 1) on the hero; the columns and the story bars
// are pure CSS from there. With reduced motion there is no pinning and no story: the card shows its
// first state and the wall stands still.
//
// Content lives in src/data/site.js: HERO_CHAPTERS (the words) and HERO_WALL (the photographs).
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';
import { SITE, EVENTS, HERO_CHAPTERS, HERO_WALL } from '../data/site';
import { todayISO, splitShortDate } from '../utils/dates';
import lionFace from '../Logos/logo lion face.png?w=160';
import { ArrowRightIcon } from './icons';

const photos = import.meta.glob('../Photos/hero-*.jpg', { eager: true, query: '?w=520', import: 'default' });

// where each chapter starts, as a fraction of the pinned scroll (the last one holds until release)
const STARTS = [0, 0.1, 0.32, 0.54, 0.76, 1];
const EASE = [0.16, 1, 0.3, 1];

const swap = {
  enter: dir => ({ y: dir > 0 ? '100%' : '-100%', opacity: 0 }),
  center: { y: 0, opacity: 1, transition: { duration: 0.55, ease: EASE } },
  exit: dir => ({ y: dir > 0 ? '-70%' : '70%', opacity: 0, transition: { duration: 0.28, ease: EASE } }),
};

// the title as its lines (HERO_CHAPTERS `title`, split on "|"), with the accent line in gold
function renderTitle(title, accent) {
  return title.split('|').map((line, i) => <span key={i} className={`t-l${i === accent ? ' acc' : ''}`}>{line} </span>);
}

export default function Hero() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [chapter, setChapter] = useState(0);
  const [dir, setDir] = useState(1);
  const current = useRef(0);

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const update = v => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--p', v.toFixed(4));
    const c = v < STARTS[1] ? 0 : v < STARTS[2] ? 1 : v < STARTS[3] ? 2 : v < STARTS[4] ? 3 : 4;
    if (c !== current.current) {
      setDir(c > current.current ? 1 : -1);
      current.current = c;
      setChapter(c);
    }
  };
  useMotionValueEvent(scrollYProgress, 'change', v => { if (!reduce) update(v); });
  useEffect(() => { if (!reduce) update(scrollYProgress.get()); }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayISO();
  const nextEvent = [...EVENTS]
    .filter(e => !e.hidden && typeof e.dateISO === 'string' && e.dateISO >= today)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO))[0] || null;
  const { day, month } = nextEvent ? splitShortDate(nextEvent.date) : { day: '', month: '' };

  const ch = HERO_CHAPTERS[chapter] || HERO_CHAPTERS[0];

  return (
    <section id="home" className={`hero t-bright${reduce ? ' is-still' : ''}`} ref={ref}>
      <div className="hero-stage">
        <div className="field-pattern" aria-hidden="true" />
        <div className="field-disc" aria-hidden="true" />
        <div className="hero-wall" aria-hidden="false" role="group" aria-label="Photos from the 2026 season">
          {HERO_WALL.map((tiles, i) => (
            <div key={i} className={`wall-col ${i % 2 === 0 ? 'up' : 'down'}`}>
              <motion.div
                className="wall-col-in"
                initial={reduce ? false : { opacity: 0, y: 48, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.75, ease: EASE, delay: 0.1 + i * 0.08 }}
              >
                {tiles.map((t, k) => {
                  const src = photos[`../Photos/${t.photo}`];
                  if (!src) return null;
                  return (
                    <figure className="wall-tile" key={`${t.photo}-${k}`} style={{ aspectRatio: t.ar }}>
                      <img src={src} alt={t.alt} decoding="async" draggable={false} {...(i === 0 && k === 0 ? { fetchpriority: 'high' } : {})} />
                    </figure>
                  );
                })}
              </motion.div>
            </div>
          ))}
        </div>

        <div className="scroll-cue" aria-hidden="true">Scroll <ArrowRightIcon size={16} /></div>

        <div className="hero-card-pos">
          <motion.div
            className="hero-card"
            initial={reduce ? false : { opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.2 }}
          >
            <img className="card-lion" src={lionFace} alt="" />

            {!reduce && (
              <div className="stories" aria-hidden="true">
                {HERO_CHAPTERS.map((_, i) => (
                  <i key={i} style={{ '--s': STARTS[i], '--e': STARTS[i + 1] }}><b /></i>
                ))}
              </div>
            )}

            <p className="hero-hello">
              <span lang="si">ආයුබෝවන්</span>
              <span lang="ta">வணக்கம்</span>
              <span lang="en">Welcome</span>
            </p>

            {/* screen readers get the page's real heading and description once; the swapping words are decoration */}
            <h1 className="sr-only">A home away from home.</h1>
            <p className="sr-only">{SITE.description}</p>

            <div className="hero-swap" aria-hidden="true">
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <motion.div key={chapter} className="swap-in" custom={dir} variants={swap} initial="enter" animate="center" exit="exit">
                  <div className="hero-title">{renderTitle(ch.title, ch.accent)}</div>
                  <p className="hero-text"><span className="t-long">{ch.text || SITE.description}</span><span className="t-short">{ch.short || ch.text || SITE.description}</span></p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="hero-actions">
              <a href="#join" className="btn btn-next">Join ALSA <ArrowRightIcon /></a>
              <a href="#events" className="btn btn-ghost">See what's on</a>
            </div>

            <a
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
                <span className="ht-title">{nextEvent ? nextEvent.title : 'The next date isn\'t set yet'}</span>
                <span className="ht-meta">
                  {nextEvent ? `${nextEvent.time} · ${nextEvent.location}` : `It goes up on ${SITE.instagramHandle} first`}
                </span>
              </span>
              <span className="ht-arrow" aria-hidden="true"><ArrowRightIcon size={22} /></span>
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
