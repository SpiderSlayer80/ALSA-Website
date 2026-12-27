// The two sheets that src/context/SheetContext.jsx opens. The forms inside them load while the visitor looks at the
// rest of the page, so the page itself stays light.
import { lazy, Suspense, useEffect, useState } from 'react';
import { useSheets } from '../context/SheetContext';
import ErrorBoundary from './ErrorBoundary';
import Sheet from './Sheet';

const forms = { join: () => import('./JoinForm'), ask: () => import('./AskForm') };
const JoinForm = lazy(forms.join);
const AskForm = lazy(forms.ask);

export default function Sheets() {
  const { open, start, close } = useSheets();
  const [used, setUsed] = useState({}); // which sheets have been opened: a form keeps its answers when it closes
  const [joined, setJoined] = useState(false);

  if (open && !used[open]) setUsed({ ...used, [open]: true });

  useEffect(() => {
    const idle = window.requestIdleCallback ?? (then => setTimeout(then, 3000));
    // a form that cannot load now is asked for again when somebody opens its sheet
    idle(() => { Promise.all([forms.join(), forms.ask()]).catch(() => {}); });
  }, []);

  const loading = <p className="where">One moment.</p>;
  return (
    <>
      <Sheet open={open === 'join'} onClose={close} title="Join ALSA" titleHidden={joined}>
        {used.join && (
          <ErrorBoundary>
            <Suspense fallback={loading}><JoinForm start={start} onJoined={setJoined} onClose={close} /></Suspense>
          </ErrorBoundary>
        )}
      </Sheet>
      <Sheet open={open === 'ask'} onClose={close} title="Ask us something">
        <p className="where">This goes straight to the committee.</p>
        {used.ask && (
          <ErrorBoundary>
            <Suspense fallback={loading}><AskForm /></Suspense>
          </ErrorBoundary>
        )}
      </Sheet>
    </>
  );
}
