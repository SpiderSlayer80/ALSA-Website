import { useEffect, useState, useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion, AnimatePresence } from 'framer-motion';
import { SITE, EVENTS, HERO_WORDS } from '../data/site';
import { todayISO, splitShortDate } from '../utils/dates';
import lionFace from '../Logos/logo lion face.png';
import logoText from '../Logos/logo text.png';
import photo1 from '../Photos/20250313_131748.jpg';
import photo2 from '../Photos/IMG_0278.jpeg';
import photo3 from '../Photos/Post.jpg';

export default function Hero() {
  const ref = useRef(null);

  // Next visible event on or after today, in the visitor's own timezone (site.js keeps
  // dates as YYYY-MM-DD).
  const today = todayISO();
  const nextEvent = [...EVENTS]
    .filter(e => !e.hidden && typeof e.dateISO === 'string' && e.dateISO >= today)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO))[0] || null;
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });

  // Fewer scroll transforms = less JS work per frame
  // (The orbs no longer parallax: their CSS float animation overrides the inline transform,
  // so the scroll transform was recomputed every frame for no visible effect.)
  const yContent       = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const opacityContent = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const reduce = useReducedMotion();

  // Pause the hero's endless loops (word rotator, lion drift, scroll cue, orb floats)
  // while the hero is scrolled out of view.
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [wordIndex, setWordIndex] = useState(0);

  // The greeting cycles through each language once, then rests on the first, so the hero
  // is not endlessly moving (and a reader is not chasing a changing word).
  const ticks = useRef(0);
  useEffect(() => {
    if (!inView) return undefined;
    const t = setInterval(() => {
      ticks.current += 1;
      if (ticks.current >= HERO_WORDS.length) {
        setWordIndex(0);
        clearInterval(t);
        return;
      }
      setWordIndex(i => (i + 1) % HERO_WORDS.length);
    }, 2400);
    return () => clearInterval(t);
  }, [inView]);

  return (
    <section id="home" ref={ref} className={inView ? undefined : 'hero-offscreen'}>
      <div className="hero-canvas">
        {/* Photos are static — no per-photo parallax to keep scroll smooth */}
        <div className="hero-photos">
          <div className="hero-photo hp1">
            <img src={photo1} alt="" decoding="async" fetchpriority="high" />
          </div>
          <div className="hero-photo hp2">
            <img src={photo2} alt="" decoding="async" fetchpriority="low" />
          </div>
          <div className="hero-photo hp3">
            <img src={photo3} alt="" decoding="async" fetchpriority="low" />
          </div>
        </div>

        <div className="hero-photo-overlay" />

      </div>

      <motion.div className="hero-content" style={reduce ? undefined : { y: yContent, opacity: opacityContent }}>


        <motion.h1
          className="hero-h1"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.12 }}
        >
          <img src={logoText} className="hero-logo-text" alt="ALSA" decoding="async" fetchpriority="high" />
          <span className="hero-rotator" aria-hidden="true">
            <AnimatePresence mode="wait">
              <motion.span
                key={HERO_WORDS[wordIndex]}
                className="outline"
                initial={{ y: '110%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '-110%', opacity: 0 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                {HERO_WORDS[wordIndex]}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.h1>

        <motion.p
          className="hero-fullname"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.28 }}
        >
          {SITE.fullName}
        </motion.p>

        <motion.p
          className="hero-desc"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.38 }}
        >
          {SITE.description}
        </motion.p>

        <motion.div
          className="hero-btns"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.48 }}
        >
          <motion.a href="#join" className="btn-g" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
            Join ALSA <span className="btn-arrow">→</span>
          </motion.a>
          <motion.a href="#about" className="btn-o" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
            Our Story <span className="btn-arrow">↓</span>
          </motion.a>
        </motion.div>

        {/* Ticket stub — the next event, torn straight off the events calendar.
            Falls back to an Instagram nudge when nothing is scheduled. */}
        <motion.a
          href={nextEvent ? '#events' : SITE.instagram}
          {...(nextEvent ? {} : { target: '_blank', rel: 'noreferrer' })}
          className="hero-ticket"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.58 }}
        >
          {nextEvent ? (
            <span className="ht-date">
              <span className="ht-day">{splitShortDate(nextEvent.date).day}</span>
              <span className="ht-month">{splitShortDate(nextEvent.date).month}</span>
            </span>
          ) : (
            <span className="ht-date ht-date-lion">
              <img src={lionFace} alt="" />
            </span>
          )}
          <span className="ht-divider" aria-hidden="true" />
          <span className="ht-body">
            <span className="ht-eyebrow">{nextEvent ? 'Up next' : 'Between events'}</span>
            <span className="ht-title">{nextEvent ? nextEvent.title : 'Next event to be announced'}</span>
            <span className="ht-meta">
              {nextEvent
                ? `${nextEvent.time} · ${nextEvent.location}`
                : `Follow ${SITE.instagramHandle} to be first in line`}
            </span>
          </span>
          <span className="ht-arrow" aria-hidden="true">→</span>
        </motion.a>
      </motion.div>
    </section>
  );
}
