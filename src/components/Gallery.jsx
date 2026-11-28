import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GALLERY_EVENTS } from '../data/site';
import { CameraIcon } from './icons';

const covers = import.meta.glob('../Covers/*', { eager: true, as: 'url' });
function getCover(filename) {
  if (!filename) return null;
  // Strip any leading path the user may have typed — only the filename matters
  const name = filename.replace(/^.*[\\/]/, '');
  return covers[`../Covers/${name}`] ?? null;
}

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};

const item = {
  hidden: { opacity: 0, scale: 0.94, y: 20 },
  show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
};

const miniItem = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
};

function GalleryCard({ ev, variants, style, mini = false, activeCard, setActiveCard }) {
  const key = ev.title + ev.year;
  // Fade the cover in once it has loaded (a failed image is shown too, so its alt text appears).
  const [loaded, setLoaded] = useState(false);
  // Events with an album are a real link that opens it in a new tab; the rest are a captioned photo.
  const interactive = Boolean(ev.albumUrl);
  const Tag = interactive ? motion.a : motion.div;
  const linkProps = interactive ? {
    href: ev.albumUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': `${ev.title}, ${ev.date}. Opens the photo album in a new tab.`,
  } : {};
  const cover = getCover(ev.photo);

  return (
    <Tag
      variants={variants}
      className={`${mini ? 'g-mini-card' : 'g-card'} ${interactive ? '' : 'g-card-static'}`}
      style={style}
      {...linkProps}
      whileHover={interactive ? { y: -2 } : {}}
      transition={{ duration: 0.3 }}
    >
      {cover ? (
        <img
          src={cover}
          alt={ev.title}
          loading="lazy"
          className={loaded ? 'is-loaded' : undefined}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          ref={el => { if (el && el.complete) setLoaded(true); }}
        />
      ) : (
        <div className="g-ph">
          <div className="g-ph-icon"><CameraIcon size={mini ? 26 : 40} /></div>
          <div className="g-ph-text">{mini ? 'Coming soon' : 'Photo coming soon'}</div>
        </div>
      )}

      {/* Always-visible bottom info overlay */}
      <div className="g-overlay">
        <div className="g-tag">{ev.date}</div>
        <div className="g-cap" style={mini ? { fontSize: '0.88rem' } : {}}>{ev.title}</div>
        {interactive && <div className="g-hint" aria-hidden="true">View photos →</div>}
      </div>
    </Tag>
  );
}

export default function Gallery() {
  const [activeYear, setActiveYear] = useState(null);
  const [activeCard, setActiveCard] = useState(null);

  const years = useMemo(
    () => [...new Set(GALLERY_EVENTS.map(e => e.year))].sort((a, b) => b - a),
    []
  );

  const yearEvents = useMemo(
    () => (activeYear ? GALLERY_EVENTS.filter(e => e.year === activeYear) : []),
    [activeYear]
  );

  const handleYear = y => {
    setActiveYear(prev => (prev === y ? null : y));
    setActiveCard(null);
  };

  return (
    <section id="gallery" onClick={() => setActiveCard(null)}>
      <motion.div
        className="section-head"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        onClick={e => e.stopPropagation()}
      >
        <h2 className="sec-h" style={{ color: 'var(--blue)' }}>Our Events Gallery</h2>
        <p className="section-sub">Select an event to see its photos.</p>
      </motion.div>

      {/* ── Main featured grid ── */}
      <motion.div
        className="g-grid"
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-50px' }}
        onClick={e => e.stopPropagation()}
      >
        {GALLERY_EVENTS.slice(0, 6).map((ev, i) => (
          <GalleryCard
            key={ev.title + ev.year}
            ev={ev}
            variants={item}
            style={i === 0 ? { gridColumn: 'span 2', gridRow: 'span 2' } : undefined}
            mini={i > 0}
            activeCard={activeCard}
            setActiveCard={setActiveCard}
          />
        ))}
      </motion.div>

      {/* ── Browse by year ── */}
      <motion.div
        className="g-browse"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="g-browse-header">
          <div className="g-browse-rule" />
          <span className="g-browse-label">Browse by Year</span>
          <div className="g-browse-rule" />
        </div>

        <div className="g-year-tabs">
          {years.map(y => (
            <button
              key={y}
              type="button"
              className={`g-year-tab ${activeYear === y ? 'is-active' : ''}`}
              aria-pressed={activeYear === y}
              onClick={() => handleYear(y)}
            >
              {y} <span className="g-count">({GALLERY_EVENTS.filter(e => e.year === y).length})</span>
            </button>
          ))}
        </div>

        <AnimatePresence initial={false}>
          {activeYear && (
            <motion.div
              key={activeYear}
              className="g-year-grid"
              variants={container}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, y: -10, transition: { duration: 0.25 } }}
              onClick={e => e.stopPropagation()}
            >
              {yearEvents.length > 0 ? (
                yearEvents.map(ev => (
                  <GalleryCard
                    key={ev.title}
                    ev={ev}
                    variants={miniItem}
                    mini
                    activeCard={activeCard}
                    setActiveCard={setActiveCard}
                  />
                ))
              ) : (
                <p className="g-empty">No events recorded for {activeYear} yet.</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
