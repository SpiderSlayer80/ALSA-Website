// Stops one broken or unloadable section from blanking the whole page.
//
// Sections are loaded on demand, and right after a redeploy the old file names no longer exist. So a section
// that fails to load reloads the page once; if it still fails, it shows a short message and the rest stays.
import { Component } from 'react';

const RELOAD_KEY = 'alsaReloadedAt';
const isLoadError = error => /dynamically imported module|module script|Loading chunk|preload/i.test(String(error?.message));

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
    if (!isLoadError(error)) return;
    try {
      // at most once a minute, so a file that is really missing cannot cause a reload loop
      const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
      if (Date.now() - last > 60000) {
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch { /* storage blocked: the message below is enough */ }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <div className="section-error" role="alert">
        <p>This part of the page didn&rsquo;t load.</p>
        <button type="button" className="btn-next" onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    );
  }
}
