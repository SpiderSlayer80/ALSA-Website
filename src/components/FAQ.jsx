// FAQ — accordion of frequently asked questions. Only one item is open at a time.
// Clicking an open item collapses it; clicking a closed item expands it with an
// animated height transition. The plus icon rotates 45° to become a cross (CSS transition).
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FAQ as FAQ_ITEMS } from '../data/site';
import { PlusIcon } from './icons';

export default function FAQ() {
  const [open, setOpen] = useState(0);

  return (
    <section id="faq" className="faq t-paper">
      <div className="lattice" aria-hidden="true" />
      <div className="faq-layout">
      <motion.div
        className="section-head"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      >
        <h2 className="sec-h">Frequently asked</h2>
      </motion.div>

      <div className="faq-list">
        {FAQ_ITEMS.map((item, i) => {
          const isOpen = open === i;
          return (
            <motion.div
              key={item.q}
              className={`faq-item ${isOpen ? 'open' : ''}`}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.4, delay: Math.min(i, 5) * 0.04, ease: [0.23, 1, 0.32, 1] }}
            >
              <button className="faq-q" type="button" aria-expanded={isOpen} aria-controls={`faq-a-${i}`} id={`faq-q-${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                <span>{item.q}</span>
                <span className="faq-plus" aria-hidden="true"><PlusIcon size={18} /></span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={`faq-a-${i}`}
                    role="region"
                    aria-labelledby={`faq-q-${i}`}
                    className="faq-a-wrap"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <p className="faq-a">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
      </div>
    </section>
  );
}
