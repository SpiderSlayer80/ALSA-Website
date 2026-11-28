// Sponsors — the businesses that back ALSA, as a plain grid (it used to be a scrolling marquee).
// To add a sponsor, drop a photo in src/sponsors/ and edit SPONSORS in src/data/site.js.
import { SPONSORS } from '../data/site';
import { useReveal } from '../hooks/useReveal';
import { ArrowRightIcon } from './icons';
import LazyImg from './LazyImg';

const sponsorImages = import.meta.glob('../sponsors/*', { eager: true, query: '?w=480', import: 'default' });
function getSponsorPhoto(filename) {
  if (!filename) return null;
  return sponsorImages[`../sponsors/${filename}`] ?? null;
}

export default function Sponsors() {
  const ref = useReveal();
  if (!SPONSORS.length) return null;

  return (
    <section id="sponsors" className="sponsors t-paper" ref={ref}>
      <div className="lattice" aria-hidden="true" />
      <div className="section-head">
        <h2 className="sec-h" data-r>Sponsors</h2>
        <p className="section-sub" data-r style={{ '--i': 1 }}>
          Local Sri Lankan businesses that help pay for ALSA events.{' '}
          <a href="#contact" className="inline-link">Talk to us about sponsoring <ArrowRightIcon /></a>
        </p>
      </div>

      <ul className="sponsors-grid">
        {SPONSORS.map((s, i) => {
          const photo = getSponsorPhoto(s.photo);
          return (
            <li key={`${s.name}-${i}`} className="sponsor-chip" data-r style={{ '--i': i }}>
              <div className="sponsor-photo">
                {photo ? (
                  <LazyImg src={photo} alt={s.name} />
                ) : (
                  <div className="sponsor-photo-fallback" aria-hidden="true">{s.name.charAt(0)}</div>
                )}
              </div>
              <span className="sponsor-name">{s.name}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
