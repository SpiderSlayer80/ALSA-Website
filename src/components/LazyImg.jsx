// LazyImg — an <img> that only gets its src once it comes within `margin` of the screen.
// The browser's own loading="lazy" fetched every photo on this page at load (measured: the
// team, gallery and sponsor pictures all started downloading at ~100ms with the page at the
// top), so this decides with an IntersectionObserver instead, after layout. loading="lazy"
// stays on as a second guard. Use it for any photo below the first screen.
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';

const LazyImg = forwardRef(function LazyImg({ src, margin = '800px', ...rest }, forwardedRef) {
  const elRef = useRef(null);
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined');

  const setRef = useCallback(el => {
    elRef.current = el;
    if (typeof forwardedRef === 'function') forwardedRef(el);
    else if (forwardedRef) forwardedRef.current = el;
  }, [forwardedRef]);

  useEffect(() => {
    const el = elRef.current;
    if (near || !el) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); io.disconnect(); }
    }, { rootMargin: `${margin} 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [near, margin]);

  return <img ref={setRef} src={near ? src : undefined} loading="lazy" decoding="async" {...rest} />;
});

export default LazyImg;
