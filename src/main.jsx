// ENTRY POINT — this is the first file that runs.
// It mounts the whole app into the <div id="root"> in → index.html
// The entire page lives inside → src/App.jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import './styles/site.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* reducedMotion="user": visitors who ask their device for less motion get no transform or
        layout animations from framer-motion (opacity fades stay), matching the CSS block. */}
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </MotionConfig>
  </StrictMode>
);
