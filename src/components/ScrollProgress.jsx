// ScrollProgress — the "rail": the saffron and green bars of the Sri Lankan flag standing at the
// left edge of the page (a thin strip across the top on phones). The dark fill grows down the
// saffron bar as the page is read. Progress is written to one CSS variable, so only the fill
// element is affected (no layout, no re-render).
import { useEffect, useRef } from 'react';

export default function ScrollProgress() {
  const ref = useRef(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (ref.current) ref.current.style.setProperty('--p', p.toFixed(4));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="rail" ref={ref} aria-hidden="true">
      <span className="rail-bar rail-green" />
      <span className="rail-bar rail-saffron"><i className="rail-fill" /></span>
    </div>
  );
}
