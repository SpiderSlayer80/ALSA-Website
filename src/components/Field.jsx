// One question in a form: the label, the field, and under it a hint or what needs fixing.
// `as` makes it a select or a textarea instead of an input, `control` puts something else in its place.
// `half` lets two short questions share a line on a wide screen, `toTop` leaves the field room at the top of a phone for
// the list that opens under it. `onChange` gets the new value.
export default function Field({ id, label, optional, hint, error, half, toTop, as: Tag = 'input', control, onChange, children, ...rest }) {
  const note = error || hint;
  return (
    <div className={`field${half ? ' half' : ''}${toTop ? ' to-top' : ''}`}>
      <label htmlFor={id}>{label}{optional && <span className="opt"> optional</span>}</label>
      {control ?? (
        <Tag
          id={id}
          type={Tag === 'input' ? 'text' : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          onChange={event => onChange(event.target.value)}
          {...rest}
        >
          {children}
        </Tag>
      )}
      {note && <p className={error ? 'err' : 'hint'} id={`${id}-note`} role={error ? 'alert' : undefined}>{note}</p>}
    </div>
  );
}
