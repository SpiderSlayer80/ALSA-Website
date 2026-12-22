// ROOT COMPONENT — assembles every section of the page in order.
// To edit a section, open the matching file listed next to each import.
// Data/content for most sections lives in → src/data/site.js

import { useState, lazy, Suspense } from 'react';

// ── Context (global state) ────────────────────────────────────────────────────
import { ToastProvider } from './context/ToastContext';
import ErrorBoundary from './components/ErrorBoundary';
import useHashScroll from './hooks/useHashScroll';

// ── Above-the-fold (loaded eagerly so first paint is complete) ────────────────
import ScrollProgress from './components/ScrollProgress';
import Modal          from './components/Modal';
import Nav            from './components/Nav';
import Hero           from './components/Hero';
import About          from './components/About';
import Events         from './components/Events';

// ── Below-the-fold (deferred — split into a separate chunk) ───────────────────
const Gallery      = lazy(() => import('./components/Gallery'));
const Team         = lazy(() => import('./components/Team'));
const Sponsors     = lazy(() => import('./components/Sponsors'));
const FAQ          = lazy(() => import('./components/FAQ'));
const Join         = lazy(() => import('./components/Join'));
const Contact      = lazy(() => import('./components/Contact'));
const StickyJoin   = lazy(() => import('./components/StickyJoin'));
const Footer       = lazy(() => import('./components/Footer'));
const ScrollToTop  = lazy(() => import('./components/ScrollToTop'));

// Reserves vertical space while a chunk loads so layout doesn't jump.
const SectionPlaceholder = () => <div style={{ minHeight: '60vh' }} aria-busy="true" />;

export default function App() {
  const [modal, setModal] = useState({ open: false, email: '', payNote: '', saved: true });
  useHashScroll();

  function handleSuccess(email, payNote, saved) {
    setModal({ open: true, email, payNote, saved });
  }

  // each section fails on its own, so one that cannot load never blanks the page
  const section = (element, quiet) => (
    <ErrorBoundary quiet={quiet}>
      <Suspense fallback={quiet ? null : <SectionPlaceholder />}>{element}</Suspense>
    </ErrorBoundary>
  );

  return (
    <ToastProvider>
      <a className="skip-link" href="#main">Skip to content</a>
      <ScrollProgress />

      <Nav />

      <main id="main">
        <Hero />
        <About />
        <Events />
        {section(<Gallery />)}
        {section(<Join onSuccess={handleSuccess} />)}
        {section(<FAQ />)}
        {section(<Team />)}
        {section(<Sponsors />)}
        {section(<Contact />)}
      </main>

      {section(<Footer />, true)}
      {section(<ScrollToTop />, true)}
      {section(<StickyJoin />, true)}

      <Modal
        open={modal.open}
        email={modal.email}
        payNote={modal.payNote}
        saved={modal.saved}
        onClose={() => setModal(m => ({ ...m, open: false }))}
      />
    </ToastProvider>
  );
}
