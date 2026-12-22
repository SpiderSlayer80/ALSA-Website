// ENTRY POINT — this is the first file that runs.
// It mounts the whole app into the <div id="root"> in → index.html
// Global styles are loaded here → src/styles/site.css
// The entire page lives inside → src/App.jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import './styles/site.css'; // → src/styles/global.css  (fonts, colours, base CSS)
import App from './App.jsx';  // → src/App.jsx            (root component, assembles all sections)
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
