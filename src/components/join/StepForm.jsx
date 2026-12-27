// StepForm — the frame every step of the Join form shares: "Step 2 of 3", the title, and sliding in and out.
// onShown runs once the step has slid in (Join uses it to move focus to the title).
import { motion } from 'framer-motion';

const slide = {
  enter: { opacity: 0, x: 30 },
  center: { opacity: 1, x: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: -30, transition: { duration: 0.3 } },
};

export default function StepForm({ step, title, onSubmit, onShown, children }) {
  return (
    <motion.form
      noValidate
      onSubmit={e => { e.preventDefault(); onSubmit(); }}
      variants={slide}
      initial="enter"
      animate="center"
      exit="exit"
      onAnimationComplete={def => { if (def === 'center') onShown(); }}
    >
      <div className="step-label">Step {step} of 3</div>
      <div className="step-title" tabIndex={-1}>{title}</div>
      {children}
    </motion.form>
  );
}
