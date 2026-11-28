// Sponsors — infinite horizontal scrolling marquee of partner/sponsor cards.
// Each card shows the sponsor's photo and name.
// To add a sponsor, drop a photo in src/sponsors/ and edit SPONSORS in src/data/site.js.
import { motion } from 'framer-motion';
import { SPONSORS } from '../data/site';

const sponsorImages = import.meta.glob('../sponsors/*', { eager: true, as: 'url' });
function getSponsorPhoto(filename) {
  if (!filename) return null;
  return sponsorImages[`../sponsors/${filename}`] ?? null;
}

export default function Sponsors() {
  // The marquee needs two identical halves, each at least as wide as the screen, so it can
  // loop seamlessly. With only one or two sponsors a simple doubled list leaves a gap, so each
  // half repeats the list until it holds at least 8 chips.
  if (!SPONSORS.length) return null;
  const perHalf = Math.max(1, Math.ceil(8 / SPONSORS.length));
  const half = Array.from({ length: perHalf }, () => SPONSORS).flat();
  const loop = [...half, ...half];

  return (
    <section id="sponsors">
      <motion.div
        className="section-head"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="sec-eyebrow" style={{ justifyContent: 'center' }}>Backed By</div>
        <h2 className="sec-h" style={{ color: 'var(--blue)' }}>Our Partners & Sponsors</h2>
        <p className="section-sub">
          Local Sri Lankan businesses powering our community.{' '}
          <a href="#contact" className="inline-link">Become a sponsor →</a>
        </p>
      </motion.div>

      <div className="sponsors-marquee">
        <div className="sponsors-track">
          {loop.map((s, i) => {
            const photo = getSponsorPhoto(s.photo);
            return (
              <div key={i} className="sponsor-chip">
                <div className="sponsor-photo">
                  {photo ? (
                    <img src={photo} alt={s.name} loading="lazy" />
                  ) : (
                    <div className="sponsor-photo-fallback">{s.name.charAt(0)}</div>
                  )}
                </div>
                <span className="sponsor-name">{s.name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
