// The first file that runs. It puts the page (src/App.jsx) into the empty box in index.html.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/site.css';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { todayISO } from './utils/dates';

// A tab left open for days would go on showing an event that is over. When somebody comes back to it on another day,
// the page loads again, unless they are in the middle of a form.
const openedOn = todayISO();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !navigator.onLine || todayISO() === openedOn) return;
  if (!document.querySelector('.sheet[open]')) window.location.reload();
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
