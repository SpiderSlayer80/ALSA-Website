// About — the statement, the club in one paragraph, and what it does, as a plain ruled list
// (not four equal cards). Sits on the gold field.
import { PILLARS } from '../data/site';
import { useReveal } from '../hooks/useReveal';
import { LampIcon, PeopleIcon, CapIcon, CricketIcon } from './icons';
import nzFlag from '../flags/New Zealand flag.svg';
import lkFlag from '../flags/Sri Lankan flag.svg';

const PILLAR_ICONS = {
  lamp: <LampIcon size={38} />,
  people: <PeopleIcon size={38} />,
  cap: <CapIcon size={38} />,
  cricket: <CricketIcon size={38} />,
};

export default function About() {
  const ref = useReveal();
  return (
    <section id="about" className="about t-gold" ref={ref}>
      <div className="lattice" aria-hidden="true" />
      <div className="wrap">
        <h2 className="sec-h about-h" data-r>
          Sri Lankan students.<br />One Auckland network.
        </h2>
        <div className="about-grid">
          <div>
            <div className="about-flags" aria-hidden="true" data-r style={{ '--i': 1 }}>
              <img src={lkFlag} alt="" loading="lazy" decoding="async" />
              <span className="afd-line" />
              <img src={nzFlag} alt="" loading="lazy" decoding="async" />
            </div>
            <p className="about-lead" data-r style={{ '--i': 2 }}>
              ALSA started in 2020 so Sri Lankan students in Auckland could find each
              other. Five years on, we're the largest Sri Lankan student collective in
              New Zealand: undergrads, postgrads and alumni across every major
              university, still run entirely by students, for students.
            </p>
          </div>

          <ul className="pillars">
            {PILLARS.map((pillar, i) => (
              <li key={pillar.title} className="pillar" data-r style={{ '--i': i + 1 }}>
                <span className="pillar-icon">{PILLAR_ICONS[pillar.icon] || pillar.icon}</span>
                <div>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
