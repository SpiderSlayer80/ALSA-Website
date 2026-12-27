// Runs a plain-JavaScript behaviour (src/behaviours/) on a section once it is on the page.
//
// React draws the words and pictures; a behaviour only adds the movement: dragging, tearing, running the film.
// It gets the section's element and a `signal`. Everything it starts must end when that signal aborts:
// pass { signal } to addEventListener, and use the helpers in src/utils/dom.js for observers.
// It reads its options once, when it starts.
import { useEffect, useRef } from 'react';

export default function useBehaviour(behaviour, options) {
  const ref = useRef(null);
  const start = useRef({ behaviour, options });
  useEffect(() => {
    const stop = new AbortController();
    start.current.behaviour(ref.current, { signal: stop.signal, ...start.current.options });
    return () => stop.abort();
  }, []);
  return ref;
}
