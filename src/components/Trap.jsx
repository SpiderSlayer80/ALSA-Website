// A field people never see and bots fill in. The Apps Script throws away anything that comes with it filled in.
export default function Trap({ value, onChange }) {
  return (
    <input
      className="trap"
      type="text"
      name="website"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden="true"
      value={value}
      onChange={event => onChange(event.target.value)}
    />
  );
}
