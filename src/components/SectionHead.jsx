// SectionHead — a section's title and the line under it, rising into view once. Used by Events, Gallery, FAQ and Team.
import { motion } from 'framer-motion';

export default function SectionHead({ title, children }) {
  return (
    <motion.div
      className="section-head"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <h2 className="sec-h">{title}</h2>
      {children && <p className="section-sub">{children}</p>}
    </motion.div>
  );
}
