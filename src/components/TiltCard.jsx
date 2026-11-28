// TiltCard — a card wrapper that is operable from the keyboard when it has an onClick.
// (It used to tilt in 3D with the mouse; the tilt carried no meaning, so it was removed. The
// name is kept so the Team section does not need to change.)
export default function TiltCard({ children, className = '', style, onClick }) {
  const clickable = typeof onClick === 'function';

  function handleKey(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(e);
    }
  }

  return (
    <div
      className={className}
      style={style}
      onClick={onClick}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? handleKey : undefined}
    >
      {children}
    </div>
  );
}
