// Step 3 of the sign-up form: everything once more, and the card for a Full membership.
// The three card fields belong to Stripe, so the card number never touches this site.
import { FULL_PRICE, SITE } from '../data/site';
import { membershipEnds } from '../utils/dates';
import { programmeOf, universityOf } from '../utils/joinForm';
import Field from './Field';

// Stripe puts its own field inside `mount`.
function CardField({ id, label, mount, half }) {
  return (
    <div className={half ? 'field half' : 'field'} role="group" aria-labelledby={id}>
      <span className="label" id={id}>{label}</span>
      <div className="stripe-field" ref={mount} />
    </div>
  );
}

export default function JoinReview({ form, isFull, card, cardReady, setField, onChange, disabled }) {
  const rows = [
    ['Name', `${form.firstName} ${form.lastName}`.trim()],
    ['Email', form.email],
    ['Studying at', universityOf(form)],
    ['Programme', [programmeOf(form), form.year].filter(Boolean).join(', ')],
    ['Graduating', form.gradYear],
  ].filter(([, value]) => value);

  return (
    <>
      <dl className="review">
        <div>
          <dt>Membership</dt>
          <dd>
            {isFull ? `Full, ${FULL_PRICE}, until ${membershipEnds()}` : 'Social, free'}{' '}
            <button className="pen" type="button" disabled={disabled} onClick={() => onChange(1)}>Change</button>
          </dd>
        </div>
        {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      <button className="pen" type="button" disabled={disabled} onClick={() => onChange(2)}>Change your details</button>

      {!isFull && <p className="note">Social is free. We’ll email you to say you’re in.</p>}
      {isFull && (
        <>
          <div className="fields card">
            <Field
              id="join-cardholderName"
              label="Name on the card"
              autoComplete="cc-name"
              maxLength={80}
              value={form.cardholderName}
              onChange={value => setField('cardholderName', value)}
            />
            <CardField id="card-number" label="Card number" mount={card.mountNumber} />
            <CardField id="card-expiry" label="Expiry" mount={card.mountExpiry} half />
            <CardField id="card-cvc" label="CVC" mount={card.mountCvc} half />
          </div>
          <p className="note" id="pay-hint">
            {!cardReady && 'The Pay button switches on once the card details are complete. '}
            Your card goes straight to Stripe and we never see it. Changed your mind? Email {SITE.email} within 14 days
            of paying, before your first members-only event, and we’ll refund the ${SITE.fullPrice}.
          </p>
        </>
      )}
    </>
  );
}
