import { useEffect, useState, useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion, AnimatePresence } from 'framer-motion';
import { SITE, EVENTS, HERO_WORDS } from '../data/site';
import { todayISO, splitShortDate } from '../utils/dates';
import lionFace from '../Logos/logo lion face.png';
import logoFull from '../Logos/logo full lion.png';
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

  useEffect(() => {
    if (!inView) return;
    const t = setInterval(() => setWordIndex(i => (i + 1) % HERO_WORDS.length), 2400);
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

        <div className="hero-orb orb1" />
        <div className="hero-orb orb2" />
        <div className="hero-orb orb3" />
        <div className="hero-stripe" />
      </div>

      {/* Decorative watermark lion — slowly drifts so the page feels alive */}
      <motion.div
        className="hero-lion-mark"
        animate={inView ? { y: [0, -14, 0], rotate: [0, 1.2, 0] } : { y: 0, rotate: 0 }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      >
        <img src={logoFull} alt="" decoding="async" />
      </motion.div>

      <motion.div className="hero-content" style={reduce ? undefined : { y: yContent, opacity: opacityContent }}>

        <motion.img
          src={logoFull}
          className="hero-logo-full"
          alt=""
          decoding="async"
          fetchpriority="high"
          initial={{ opacity: 0, scale: 0.85, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.h1
          className="hero-h1"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.12 }}
        >
          <img src={logoText} className="hero-logo-text" alt="ALSA" decoding="async" fetchpriority="high" />
          <span className="hero-rotator">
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
            Become a Member <span className="btn-arrow">→</span>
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
            <span className="ht-title">{nextEvent ? nextEvent.title : "The next one's in the works"}</span>
            <span className="ht-meta">
              {nextEvent
                ? `${nextEvent.time} · ${nextEvent.location}`
                : `Follow ${SITE.instagramHandle} to be first in line`}
            </span>
          </span>
          <span className="ht-arrow" aria-hidden="true">→</span>
        </motion.a>
      </motion.div>

      <motion.div
        className="scroll-cue"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.6 }}
      >
        <span>Scroll</span>
        <motion.div
          className="scroll-cue-line"
          animate={inView ? { scaleY: [0, 1, 0], originY: [0, 0, 1] } : { scaleY: 0 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>
    </section>
  );
}
