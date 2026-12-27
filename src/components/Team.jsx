import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TEAM, SITE } from '../data/site';
import SectionHead from './SectionHead';
import HallOfFame from './HallOfFame';
import useOverlay from '../hooks/useOverlay';
import { CloseIcon } from './icons';
import LazyImg from './LazyImg';
import { clickable } from '../utils/clickable';

// Exec photos arrive as square portraits cut around each face (`face` in TEAM, src/data/site.js)
// and resized to 360px WebP by the image step in vite.config.js.
const photos = import.meta.glob('../exec photos/*', { eager: true, query: '?w=360&face', import: 'default' });
const intros = import.meta.glob('../Exec Intros/*', { eager: true, query: '?w=1100', import: 'default' });

function getPhoto(filename) {
  if (!filename) return null;
  const key = `../exec photos/${filename}`;
  return photos[key] ?? null;
}

function getIntro(photoFilename) {
  if (!photoFilename) return null;
  // Reuse the photo basename — e.g. 'Kalshika.JPG' → look up 'Kalshika.png'
  const base = photoFilename.replace(/\.[^.]+$/, '');
  const key = `../Exec Intros/${base}.png`;
  return intros[key] ?? null;
}

const GROUP_ORDER = ['Executive Committee', 'Managers', 'Committee', 'Junior Reps'];
// These lead; the rest sit behind one button.
const LEAD_GROUPS = ['Executive Committee', 'Managers'];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 30, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
};

function MemberCard({ m, onOpen }) {
  const photoSrc = getPhoto(m.photo);
  const introSrc = getIntro(m.photo);
  return (
    <motion.div variants={item}>
      <div
        className={`team-card${introSrc ? ' team-card-clickable' : ''}`}
        {...(introSrc ? clickable(() => onOpen({ name: m.name, role: m.role, src: introSrc })) : {})}
      >
        <div className="team-avatar">
          {photoSrc ? (
            <LazyImg src={photoSrc} alt={m.name} style={m.face ? undefined : { objectPosition: 'center top' }} />
          ) : (
            m.name.split(/\s+/).filter(Boolean).map(w => Array.from(w)[0]).join('').slice(0, 2)
          )}
        </div>
        <div className="team-name">{m.name}</div>
        <div className="team-role">{m.role}</div>
      </div>
    </motion.div>
  );
}

export default function Team() {
  const [active, setActive] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const overlayRef = useRef(null);
  useOverlay(!!active, () => setActive(null), overlayRef);

  // A group with no members is skipped, so an empty label never shows above an empty grid.
  const grouped = GROUP_ORDER.map(g => ({
    label: g,
    members: TEAM.filter(m => m.group === g),
  })).filter(g => g.members.length > 0);

  const hasLead = grouped.some(g => LEAD_GROUPS.includes(g.label));
  const visibleGroups = showAll || !hasLead ? grouped : grouped.filter(g => LEAD_GROUPS.includes(g.label));
  const hiddenCount = grouped.filter(g => !visibleGroups.includes(g)).reduce((n, g) => n + g.members.length, 0);

  return (
    <section id="team" className="team t-blue">
      <div className="lattice" aria-hidden="true" />
      <SectionHead title={`The ${SITE.committeeYear} committee`}>The students running ALSA. Tap a photo to read their intro.</SectionHead>

      {visibleGroups.map(({ label, members }) => (
        <div key={label} className="team-group">
          <motion.div
            className="team-group-label"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            {label}
          </motion.div>
          <motion.div
            className="team-grid"
            variants={container}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-40px' }}
          >
            {members.map(m => <MemberCard key={m.name} m={m} onOpen={setActive} />)}
          </motion.div>
        </div>
      ))}

      {hiddenCount > 0 && (
        <div className="team-more">
          <button type="button" className="btn-o btn-o-dark" aria-expanded={showAll} onClick={() => setShowAll(true)}>
            Meet the rest of the committee ({hiddenCount})
          </button>
        </div>
      )}
      {showAll && hasLead && grouped.length > LEAD_GROUPS.length && (
        <div className="team-more">
          <button type="button" className="btn-o btn-o-dark" aria-expanded="true" onClick={() => setShowAll(false)}>
            Show less
          </button>
        </div>
      )}

      <HallOfFame />

      <AnimatePresence>
        {active && (
          <motion.div
            ref={overlayRef}
            className="intro-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={`${active.name}, ${active.role}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setActive(null)}
          >
            <motion.button
              className="intro-close"
              onClick={e => { e.stopPropagation(); setActive(null); }}
              aria-label="Close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.15 } }}
              exit={{ opacity: 0 }}
            >
              <CloseIcon size={24} />
            </motion.button>
            <motion.img
              key={active.src}
              className="intro-img"
              src={active.src}
              alt={`${active.name}, ${active.role}`}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={e => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
