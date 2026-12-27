// HallOfFame — past ALSA committees, opened by the button at the bottom of the Team section.
// Drop a photo into src/past execs/{year}/ and it shows up; utils/pastCommittees.js explains the file names.
// 2020 gets its own "founding committee" layout, to honour the six who started ALSA.
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TrophyIcon, ChevronDownIcon, CloseIcon } from './icons';
import useOverlay from '../hooks/useOverlay';
import { clickable } from '../utils/clickable';
import { pastCommittees } from '../utils/pastCommittees';
import lionFace from '../Logos/logo lion face.png?w=120';

const allPhotos = import.meta.glob('../past execs/**/*', { eager: true, query: '?w=640', import: 'default' });
const years = pastCommittees(allPhotos);

const sectionVariants = {
  hidden: { opacity: 0, height: 0 },
  show: { opacity: 1, height: 'auto', transition: { duration: 0.4, ease: [0.23, 1, 0.32, 1] } },
};

const memberVariants = {
  hidden: { opacity: 0, y: 18, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

export default function HallOfFame() {
  const [open, setOpen] = useState(false);
  const [activeYear, setActiveYear] = useState(null);
  const [peek, setPeek] = useState(null); // { src, name }
  // The photo peek is a dialog: focus moves in, stays in, Escape closes it, focus returns.
  const peekRef = useRef(null);
  useOverlay(!!peek, () => setPeek(null), peekRef);

  const active = years.find(y => y.year === activeYear) || null;

  return (
    <div className="hof-wrap">
      <motion.button
        type="button"
        className={`hof-toggle ${open ? 'is-open' : ''}`}
        onClick={() => {
          setOpen(v => {
            const next = !v;
            if (next && !activeYear && years[0]) setActiveYear(years[0].year);
            return next;
          });
        }}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
      >
        <span className="hof-toggle-icon"><TrophyIcon size={20} /></span>
        <span className="hof-toggle-text">
          <span className="hof-toggle-title">Hall of Fame</span>
        </span>
        <span className="hof-toggle-chev" aria-hidden="true"><ChevronDownIcon size={20} /></span>
      </motion.button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="hof-body"
            className="hof-body"
            variants={sectionVariants}
            initial="hidden"
            animate="show"
            exit="hidden"
          >
            <div className="hof-inner">
              <div className="hof-intro">
                <h3 className="hof-intro-h">Every committee since 2020</h3>
                <p className="hof-intro-p">
                  The students who have run ALSA since 2020. Tap a photo to see it larger.
                </p>
              </div>

              <div className="hof-years">
                {years.map(y => (
                  <button
                    key={y.year}
                    type="button"
                    className={`hof-year ${y.year === activeYear ? 'is-active' : ''} ${y.isFounding ? 'is-founding' : ''}`}
                    aria-pressed={activeYear === y.year}
                    onClick={() => setActiveYear(y.year)}
                  >
                    {y.isFounding && <span className="hof-year-badge">Founders</span>}
                    <span className="hof-year-num">{y.year}</span>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                {active && (
                  <motion.div
                    key={active.year}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {active.isFounding ? (
                      <FoundingTeam data={active} onPeek={setPeek} />
                    ) : active.members ? (
                      <IndividualGrid data={active} onPeek={setPeek} />
                    ) : (
                      <TeamGrid data={active} onPeek={setPeek} />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Photo peek popup — shows the full uncropped photo in a floating card */}
      <AnimatePresence>
        {peek && (
          <motion.div
            ref={peekRef}
            role="dialog"
            aria-modal="true"
            aria-label={peek.name || 'Photo'}
            className="hof-peek-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setPeek(null)}
          >
            <button type="button" className="intro-close" aria-label="Close photo" onClick={() => setPeek(null)}>
              <CloseIcon size={24} />
            </button>
            <motion.div
              className="hof-peek-card"
              initial={{ opacity: 0, scale: 0.88, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 10 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={e => e.stopPropagation()}
            >
              <img src={peek.src} alt={peek.name} />
              {peek.name && <div className="hof-peek-name">{peek.name}</div>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Cards that appear one after another.
function CardGrid({ className, stagger, children }) {
  return (
    <motion.div className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: stagger } } }}>
      {children}
    </motion.div>
  );
}

// One photo that opens larger when pressed. `name` is the caption of the larger photo.
function PhotoCard({ className, frame, src, alt, name, onPeek, children }) {
  return (
    <motion.div className={`${className} hof-peekable`} variants={memberVariants} {...clickable(() => onPeek({ src, name }))}>
      <div className={frame}>
        <img loading="lazy" decoding="async" src={src} alt={alt} />
      </div>
      {children}
    </motion.div>
  );
}

function FoundingTeam({ data, onPeek }) {
  return (
    <div className="hof-founding">
      <div className="hof-founding-head">
        <div className="hof-founding-crown">
          <img src={lionFace} alt="" style={{ width: '42px', height: '42px', objectFit: 'contain' }} />
        </div>
        <h4 className="hof-founding-h">The founding committee, 2020</h4>
        <p className="hof-founding-p">The six students who started ALSA.</p>
      </div>
      <CardGrid className="hof-founding-grid" stagger={0.08}>
        {data.members.map(m => (
          <PhotoCard key={m.name} className="hof-founding-card" frame="hof-founding-frame" src={m.url} alt={m.name} name={m.name} onPeek={onPeek}>
            <div className="hof-founding-name">{m.name}</div>
            <div className="hof-founding-role">{m.role}</div>
          </PhotoCard>
        ))}
      </CardGrid>
    </div>
  );
}

function IndividualGrid({ data, onPeek }) {
  return (
    <div className="hof-year-block">
      <div className="hof-year-h">{data.year} Committee</div>
      <CardGrid className="hof-grid" stagger={0.06}>
        {data.members.map(m => (
          <PhotoCard key={m.name} className="hof-card" frame="hof-photo" src={m.url} alt={m.name} name={m.name} onPeek={onPeek}>
            <div className="hof-name">{m.name}</div>
            <div className="hof-role">{m.role}</div>
          </PhotoCard>
        ))}
      </CardGrid>
    </div>
  );
}

function TeamGrid({ data, onPeek }) {
  return (
    <div className="hof-year-block">
      <div className="hof-year-h">{data.year} Committee</div>
      <CardGrid className="hof-team-grid" stagger={0.1}>
        {data.teams.map(t => (
          <PhotoCard key={t.team} className="hof-team-card" frame="hof-team-photo" src={t.url} alt={`${data.year} ${t.team} team`} name={`${data.year} ${t.team}`} onPeek={onPeek}>
            <div className="hof-team-label">{t.team}</div>
          </PhotoCard>
        ))}
      </CardGrid>
    </div>
  );
}
