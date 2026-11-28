import { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const ToastContext = createContext(null);

// Small drawn icons (one stroke weight, currentColor) instead of text glyphs.
function ToastIcon({ type }) {
  const p = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  if (type === 'success') return <svg {...p}><polyline points="20 6 9 17 4 12" /></svg>;
  if (type === 'error') return <svg {...p}><line x1="12" y1="6" x2="12" y2="13" /><line x1="12" y1="18" x2="12.01" y2="18" /></svg>;
  return <svg {...p}><line x1="12" y1="11" x2="12" y2="18" /><line x1="12" y1="6" x2="12.01" y2="6" /></svg>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  // Each toast gets a random ID so we can remove it individually after its timer fires.
  const push = useCallback((message, type = 'info', duration = 3600) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), duration);
  }, []);

  const api = {
    success: msg => push(msg, 'success'),
    error: msg => push(msg, 'error'),
    info: msg => push(msg, 'info'),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              role={t.type === 'error' ? 'alert' : undefined}
              className={`toast toast-${t.type}`}
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 120, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            >
              <span className="toast-icon">
                <ToastIcon type={t.type} />
              </span>
              <span className="toast-msg">{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
