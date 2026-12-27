// Step 3 of Join: check the answers, then pay by card (Full) or confirm (Social).
// `card` is what useStripeCard() returns.
import { motion } from 'framer-motion';
import { SITE, FULL_PRICE, MEMBERSHIP_TIERS } from '../../data/site';
import { NOT_LISTED } from '../../data/uoaProgrammes';
import { ANOTHER_UNI } from '../../utils/joinForm';
import { membershipEnds } from '../../utils/dates';
import { LockIcon, ArrowRightIcon, ArrowLeftIcon } from '../icons';
import lionFace from '../../Logos/logo lion face.png?w=180';
import StepForm from './StepForm';

export default function PaymentStep({ form, setField, membership, card, submitting, submitError, goTo, helpRow, onSubmit, onShown }) {
  const isSocial = membership === 'social';
  const chosenTier = MEMBERSHIP_TIERS.find(tier => tier.id === membership);
  const cardReady = card.cardComplete && form.cardholderName.trim().length > 0;
  const payBlocked = submitting || (!isSocial && !cardReady);
  const ends = membershipEnds();

  // [label, answer, the step to go back to]
  const review = [
    ['Membership', isSocial ? 'Social, free' : `Full, ${FULL_PRICE}, until ${ends}`, 1],
    ['Name', `${form.firstName} ${form.lastName}`.trim(), 2],
    ['Email', form.email, 2],
    ['Studying at', (form.university === ANOTHER_UNI ? form.otherUni.trim() : form.university) + (form.year ? `, ${form.year}` : ''), 2],
  ];
  if (form.atUoA === 'Yes') {
    review.push(['Programme', form.field === NOT_LISTED ? form.otherProgramme.trim() : form.field, 2]);
    review.push(['Graduating', form.gradYear, 2]);
  }

  return (
    <StepForm step={3} title={isSocial ? 'Check and confirm' : 'Check and pay'} onSubmit={onSubmit} onShown={onShown}>
      <dl className="review-box">
        {review.map(([label, value, step]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value} <button type="button" className="link-btn" aria-label={`Edit ${label.toLowerCase()}`} disabled={submitting} onClick={() => goTo(step)}>Edit</button></dd>
          </div>
        ))}
      </dl>
      {chosenTier && (
        <ul className="mem-perks review-perks" aria-label={`What ${isSocial ? 'Social' : 'Full'} membership includes`}>
          {chosenTier.perks.map(perk => <li key={perk}>{perk}</li>)}
        </ul>
      )}

      {isSocial ? (
        <div style={{ textAlign: 'center', padding: '36px 0' }}>
          <motion.div
            style={{ marginBottom: '18px', display: 'inline-block' }}
            animate={{ y: [0, -8, 0], rotate: [0, 4, -4, 0] }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
          >
            <img src={lionFace} alt="" style={{ width: '76px', height: '76px', objectFit: 'contain' }} />
          </motion.div>
          <p style={{ color: 'var(--muted)', lineHeight: 1.75, maxWidth: '380px', margin: '0 auto' }}>
            Social membership is free. Confirm below and we'll email you to say you're in.
          </p>
        </div>
      ) : (
        <>
          <div className="order-box">
            <div>
              <div className="olabel">ALSA Full membership</div>
              <div className="osub">Starts today, ends {ends}</div>
            </div>
            <div className="order-amt">{FULL_PRICE}</div>
          </div>
          <div className="stripe-row">
            <div className="stripe-secure">
              <LockIcon size={14} /> Secured by <span className="stripe-badge">stripe</span>
            </div>
            <div className="card-brands" style={{ marginLeft: 'auto' }}>
              <div className="cbrand" style={{ color: '#1a1f71' }}>VISA</div>
              <div className="cbrand" style={{ color: '#eb001b' }}>MC</div>
              <div className="cbrand" style={{ color: '#2e77bc' }}>AMEX</div>
            </div>
          </div>
          <div className="card-fields">
            <div className="fg full">
              <label htmlFor="join-cardholderName">Cardholder name *</label>
              <input
                id="join-cardholderName"
                autoComplete="cc-name"
                maxLength={80}
                type="text"
                placeholder="Name on card"
                value={form.cardholderName}
                onChange={e => setField('cardholderName', e.target.value)}
              />
            </div>
            <div className="fg full" role="group" aria-labelledby="lbl-card-number">
              <span className="fg-lbl" id="lbl-card-number">Card number *</span>
              <div ref={card.setNumberRef} className="stripe-field" />
            </div>
            <div className="fg" role="group" aria-labelledby="lbl-card-expiry">
              <span className="fg-lbl" id="lbl-card-expiry">Expiry *</span>
              <div ref={card.setExpiryRef} className="stripe-field" />
            </div>
            <div className="fg" role="group" aria-labelledby="lbl-card-cvc">
              <span className="fg-lbl" id="lbl-card-cvc">CVC *</span>
              <div ref={card.setCvcRef} className="stripe-field" />
            </div>
          </div>
          <div id="card-errors" role="alert" aria-live="polite">{card.cardError}</div>
          <p className="form-note">
            Refunds: email {SITE.email} within 14 days of paying, before your first members-only event.
          </p>
        </>
      )}

      {!isSocial && !cardReady && <p className="form-note" id="pay-hint">Fill in the name and card details and the Pay button will switch on.</p>}
      {submitError && <div className="fg-err cf-fail" role="alert">{submitError}</div>}
      <div className="form-nav" style={{ marginTop: '28px' }}>
        <button type="button" className="btn-back" disabled={submitting} onClick={() => goTo(2)}><ArrowLeftIcon /> Back</button>
        <motion.button
          className={`btn-next ${!isSocial ? 'btn-pay' : ''}`}
          type="submit"
          disabled={payBlocked}
          aria-describedby={!isSocial && !cardReady ? 'pay-hint' : undefined}
          whileHover={{ scale: submitting ? 1 : 1.02 }}
          whileTap={{ scale: submitting ? 1 : 0.97 }}
        >
          {submitting ? 'Processing…' : <>{isSocial ? 'Confirm and join free' : `Pay ${FULL_PRICE}`} <ArrowRightIcon /></>}
        </motion.button>
      </div>
      {helpRow}
    </StepForm>
  );
}
