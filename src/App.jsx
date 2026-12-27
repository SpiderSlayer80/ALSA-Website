// The whole page, in order. Every section is its own file in src/components/, its words are in src/data/site.js, its
// look in src/styles/ and its movement in src/behaviours/.
import { useEffect, useState } from 'react';
import { SITE } from './data/site';
import { SheetProvider } from './context/SheetContext';
import useHashScroll from './hooks/useHashScroll';
import { resendPending } from './utils/submit';
import ErrorBoundary from './components/ErrorBoundary';
import Nav from './components/Nav';
import Hero from './components/Hero';
import Join from './components/Join';
import Events from './components/Events';
import Gallery from './components/Gallery';
import FirstTime from './components/FirstTime';
import FAQ from './components/FAQ';
import Team from './components/Team';
import Sponsors from './components/Sponsors';
import Footer from './components/Footer';
import Sheets from './components/Sheets';

// The page address uses # for the sections, so the skip link moves the keyboard without changing it.
function skip(event) {
  event.preventDefault();
  document.getElementById('main').focus();
}

export default function App() {
  const [notice, setNotice] = useState('');
  useHashScroll();

  // Sign-ups from an earlier visit that never reached the member list are sent again.
  useEffect(() => {
    resendPending(SITE.sheetsUrl).then(sent => {
      if (sent) setNotice('Your earlier sign-up has now reached us, so there’s no need to join again.');
    });
  }, []);

  // each section fails on its own, so one that breaks never blanks the page
  const sections = [Hero, Join, Events, Gallery, FirstTime, FAQ, Team, Sponsors];

  return (
    <SheetProvider>
      <a className="skip" href="#main" onClick={skip}>Skip to the content</a>
      <ErrorBoundary quiet><Nav /></ErrorBoundary>
      <main id="main" tabIndex={-1}>
        {sections.map((Section, i) => <ErrorBoundary key={i}><Section /></ErrorBoundary>)}
      </main>
      <ErrorBoundary quiet><Footer /></ErrorBoundary>
      <ErrorBoundary quiet><Sheets /></ErrorBoundary>
      <div role="status">
        {notice && (
          <p className="notice">
            {notice}
            <button className="btn navy" type="button" onClick={() => setNotice('')}>Got it</button>
          </p>
        )}
      </div>
    </SheetProvider>
  );
}
