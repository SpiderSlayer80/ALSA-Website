// The sign-up form inside the "Join ALSA" sheet, in three steps: pick a membership, your details, check it over.
// The last step also takes the card for a Full membership. After it comes a ticket with your name on it.
//
// The rules (what is required, what is sent, paying and sending, the draft) are in src/utils/joinForm.js. The card
// fields are src/hooks/useStripeCard.js. This file is the steps and what happens between them.
import { useEffect, useRef, useState } from 'react';
import { FULL_PRICE, MEMBERSHIP_TIERS, SITE } from '../data/site';
import { NEXT } from '../data/tickets';
import lion from '../art/lion.svg';
import useStripeCard from '../hooks/useStripeCard';
import {
  EMPTY_FORM, NO_CARD_FORM, applyProgramme, applyUniversity, buildSignupPayload, clearDraft, completeSignup, loadDraft,
  saveDraft, submissionFor, successNote, validateDetails,
} from '../utils/joinForm';
import { isValidEmail } from '../utils/validation';
import JoinDetails from './JoinDetails';
import JoinReview from './JoinReview';
import Trap from './Trap';

const isTier = id => MEMBERSHIP_TIERS.some(tier => tier.id === id);

function PickTier({ tier, onPick }) {
  return (
    <div className="tiers" role="radiogroup" aria-label="Membership">
      {MEMBERSHIP_TIERS.map(({ id, name, price, period, summary }) => (
        <label className={tier === id ? 'tier on' : 'tier'} key={id}>
          <input type="radio" name="tier" value={id} checked={tier === id} onChange={() => onPick(id)} />
          <span className="tier-in">
            <span><b>{name}</b>{summary}</span>
            <i>{price}{period && <small>{period}</small>}</i>
          </span>
        </label>
      ))}
    </div>
  );
}

// The ticket at the end. `saved` is false when the payment went through but our member list did not answer.
function Joined({ firstName, tier, saved, note, headingRef, onClose }) {
  return (
    <div className="done">
      <div className="pass">
        <div>
          <h3 ref={headingRef} tabIndex={-1}>{saved ? <>You’re in, <span>{firstName}.</span></> : 'Payment received'}</h3>
          <p>Next up: {NEXT.name}, {NEXT.when}.</p>
        </div>
        <p><img src={lion} alt="" />{MEMBERSHIP_TIERS.find(({ id }) => id === tier).name}</p>
      </div>
      <p className="note">{note}</p>
      <button className="next" type="button" onClick={onClose}>Done</button>
    </div>
  );
}

export default function JoinForm({ start, onJoined, onClose }) {
  const [draft] = useState(loadDraft);
  const [step, setStep] = useState(draft.step === 2 ? 2 : 1);
  const [tier, setTier] = useState(isTier(draft.selMem) ? draft.selMem : '');
  const [form, setForm] = useState({ ...EMPTY_FORM, ...(draft.fields || {}) });
  const [errors, setErrors] = useState({});
  const [tierError, setTierError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [trap, setTrap] = useState(''); // see Trap.jsx
  const [joined, setJoined] = useState(null); // what the ticket at the end says
  const busy = useRef(false); // stops a double click before the button is redrawn as disabled
  const lastSubmission = useRef(null);
  const heading = useRef(null);
  const card = useStripeCard(tier === 'full');
  const isFull = tier === 'full';

  // The buttons on the page say which membership somebody wants.
  useEffect(() => {
    setJoined(null);
    onJoined(false);
    if (!isTier(start.tier)) return;
    setTier(start.tier);
    setTierError('');
    setStep(1);
  }, [start, onJoined]);

  // Keep the answers for later (never the card).
  useEffect(() => { saveDraft(step, tier, form); }, [form, step, tier]);

  // A new step starts at its heading, for the eye, the keyboard and the screen reader.
  const shown = joined ? 'joined' : step;
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    heading.current.closest('dialog').scrollTop = 0;
    heading.current.focus({ preventScroll: true });
  }, [shown]);

  // Changes an answer, and takes its error away as soon as somebody starts to fix it.
  const change = (next, ...keys) => {
    setForm(next);
    setErrors(now => (keys.some(key => now[key]) ? { ...now, ...Object.fromEntries(keys.map(key => [key, undefined])) } : now));
  };
  const setField = (key, value) => change(now => ({ ...now, [key]: value }), key);
  // the university decides which questions follow, and the programme which years there are
  const setUniversity = value => change(now => applyUniversity(now, value), 'university', 'otherUni');
  const setProgramme = value => change(now => applyProgramme(now, value), 'field');
  const checkEmail = () => {
    if (form.email.trim() && !isValidEmail(form.email)) setErrors(now => ({ ...now, email: validateDetails(form).email }));
  };

  function startOver() {
    clearDraft();
    setForm({ ...EMPTY_FORM });
    setTier('');
    setErrors({});
    setSubmitError('');
    setStep(1);
  }

  function next() {
    if (step === 1) {
      // nothing is picked for you, so nobody pays by accident
      if (tier) setStep(2);
      else setTierError('Choose Social or Full to go on.');
      return;
    }
    if (step === 2) {
      const wrong = validateDetails(form);
      setErrors(wrong);
      const [first] = Object.keys(wrong);
      if (first) document.getElementById(`join-${first}`)?.focus();
      else setStep(3);
      return;
    }
    submit();
  }

  async function submit() {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      await signUp();
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  async function signUp() {
    const name = form.cardholderName.trim();
    let payment = null;
    if (isFull) {
      const { stripe, number } = card.get();
      if (!stripe || !number) {
        card.setError(NO_CARD_FORM);
        return;
      }
      if (!name) {
        card.setError('Enter the name on the card.');
        document.getElementById('join-cardholderName')?.focus();
        return;
      }
      card.setError('');
      payment = { stripe, card: number, name, supportEmail: SITE.email };
    }

    const answers = { ...buildSignupPayload(form, tier), website: trap };
    lastSubmission.current = submissionFor(answers, lastSubmission.current);
    const data = { ...answers, submissionId: lastSubmission.current.id };
    const result = await completeSignup(data, { url: SITE.sheetsUrl, payment });

    if (result.paymentError) {
      card.setError(result.paymentError);
      return;
    }
    const saved = result.status === 'saved';
    if (!saved && !isFull) {
      // nothing was charged, so stay here with the answers in place and say what happened
      setSubmitError(result.status === 'refused' && result.error
        ? `${result.error} Nothing was saved. Email ${SITE.email} if this keeps happening.`
        : `We couldn’t reach our member list, so you’re not signed up yet. Try again in a minute, or email ${SITE.email}.`);
      return;
    }

    const confirm = saved && form.promoOptIn ? ' To get event emails, press the confirm button in that email.' : '';
    const hello = saved ? `We’ll email a confirmation to ${data.email}. ` : '';
    setJoined({
      firstName: form.firstName.trim(),
      tier,
      saved,
      note: hello + successNote(tier, result.paymentIntentId, saved, SITE.email) + confirm,
    });
    onJoined(true);
    lastSubmission.current = null;
    startOver();
  }

  if (joined) return <Joined {...joined} headingRef={heading} onClose={onClose} />;

  const titles = ['Pick a membership', 'Your details', isFull ? 'Check and pay' : 'Check it over'];
  const buttons = ['Next: your details', isFull ? 'Next: check and pay' : 'Next: check it over', isFull ? `Pay ${FULL_PRICE}` : 'Join for free'];
  const cardReady = card.complete && form.cardholderName.trim() !== '';
  // Said right above the buttons, which stay in view. On step 2 every field has its own message.
  const problem = { 1: tierError, 3: submitError || (isFull && card.error) }[step];

  return (
    <form noValidate onSubmit={event => { event.preventDefault(); next(); }}>
      <p className="where">Step {step} of 3</p>
      <h3 ref={heading} tabIndex={-1}>{titles[step - 1]}</h3>
      {step === 1 && <PickTier tier={tier} onPick={id => { setTier(id); setTierError(''); }} />}
      {step === 2 && (
        <JoinDetails
          form={form}
          errors={errors}
          setField={setField}
          setUniversity={setUniversity}
          setProgramme={setProgramme}
          checkEmail={checkEmail}
          onStartOver={startOver}
        />
      )}
      {step === 3 && (
        <JoinReview
          form={form}
          isFull={isFull}
          card={card}
          cardReady={cardReady}
          setField={setField}
          onChange={setStep}
          disabled={submitting}
        />
      )}
      <Trap value={trap} onChange={setTrap} />
      <div className="nav">
        <p className="err" role="alert">{problem}</p>
        {step > 1 && <button className="back" type="button" disabled={submitting} onClick={() => setStep(step - 1)}>Back</button>}
        <button
          className="next"
          type="submit"
          disabled={step === 3 && isFull && !cardReady}
          aria-disabled={submitting || undefined} // not `disabled`, which would take the keyboard away from it
          aria-describedby={step === 3 && isFull && !cardReady ? 'pay-hint' : undefined}
        >
          {submitting ? 'One moment…' : buttons[step - 1]}
        </button>
      </div>
    </form>
  );
}
