// Testimonials — real attributed quotes, set as type. The first is the lead; the rest sit under a
// gold rule. (Quotes are shown exactly as supplied and are never edited.)
import { TESTIMONIALS } from '../data/site';
import { useReveal } from '../hooks/useReveal';

export default function Testimonials() {
  const ref = useReveal();
  return (
    <section id="testimonials" className="testis t-bright" ref={ref}>
      <div className="lattice" aria-hidden="true" />
      <div className="section-head">
        <h2 className="sec-h" data-r>In their own words</h2>
      </div>

      <div className="quotes">
        {TESTIMONIALS.map((t, i) => (
          <blockquote key={t.name} className={`quote${i === 0 ? ' quote-lead' : ''}`} data-r style={{ '--i': i + 1 }}>
            <p>{t.quote}</p>
            <div className="quote-by">
              {t.name}
              <span>{t.role}</span>
            </div>
          </blockquote>
        ))}
      </div>
    </section>
  );
}
