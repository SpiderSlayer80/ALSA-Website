// Join — the three-step membership form. This file holds the answers, moves between the steps and submits.
//   Step 1  join/MembershipStep.jsx   Full (paid through Stripe) or Social (free)
//   Step 2  join/DetailsStep.jsx      personal and study details
//   Step 3  join/PaymentStep.jsx      check the answers, then pay or confirm
// The rules (required fields, the payload, paying and sending, the draft) are in src/utils/joinForm.js and the
// Stripe card fields in src/hooks/useStripeCard.js. After a sign-up, onSuccess() opens the welcome dialog.
import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SITE, FULL_PRICE } from '../data/site';
import { useToast } from '../context/ToastContext';
import useStripeCard from '../hooks/useStripeCard';
import { resendPending } from '../utils/submit';
import joinPhoto from '../Photos/IMG_2102.JPG?w=900'; // ?w: resized WebP at build (vite.config.js)
import LazyImg from './LazyImg';
import MembershipStep from './join/MembershipStep';
import DetailsStep from './join/DetailsStep';
import PaymentStep from './join/PaymentStep';
import { isValidEmail } from '../utils/validation';
import {
  EMPTY_FORM, FIELD_IDS, validateDetails, applyUniversity, applyProgramme, buildSignupPayload, submissionFor,
  completeSignup, loadDraft, saveDraft, clearDraft, successNote,
} from '../utils/joinForm';

// Maps step number → how much of the progress bar is filled (animated with scaleX, so layout is untouched).
const PROG = { 1: 0.33, 2: 0.66, 3: 1 };

export default function Join({ onSuccess }) {
  const toast = useToast();
  const [draft] = useState(loadDraft);
  const [step, setStep] = useState(() => (draft.step === 2 ? 2 : 1));
  const [selMem, setSelMem] = useState(() => {
    const fromLink = new URLSearchParams(window.location.search).get('tier');
    if (fromLink === 'full' || fromLink === 'social') return fromLink;
    return draft.selMem === 'social' || draft.selMem === 'full' ? draft.selMem : '';
  });
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, ...(draft.fields || {}) }));
  const [errors, setErrors] = useState({});
  const [memError, setMemError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const card = useStripeCard();
  const { stripeRef, cardElRefs, setCardError } = card;
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false); // stops a double click before the button is redrawn as disabled
  const [submitError, setSubmitError] = useState('');
  const [trap, setTrap] = useState(''); // honeypot: hidden from people, filled in by bots
  const lastSubmission = useRef(null);

  // Sign-ups from an earlier visit that never reached the member list are sent again, once per page load.
  const resent = useRef(false);
  useEffect(() => {
    if (resent.current) return;
    resent.current = true;
    resendPending(SITE.sheetsUrl).then(sent => {
      if (sent) toast.success('Your earlier sign-up has now reached us, so there\'s no need to join again.');
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the draft up to date (non-sensitive fields only).
  useEffect(() => { saveDraft(step, selMem, form); }, [form, step, selMem]);

  // After the person moves to another step, put keyboard and screen-reader focus on the new
  // step's heading. The new step only exists once the old one has animated out, so the focus
  // call waits for the new step's entrance to finish (onAnimationComplete below).
  const stepChanged = useRef(false);
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    stepChanged.current = true;
  }, [step]);
  const focusStepHeading = () => {
    if (!stepChanged.current) return;
    stepChanged.current = false;
    const shell = document.querySelector('#join .form-shell');
    if (shell) {
      const top = shell.getBoundingClientRect().top;
      if (top < 70 || top > window.innerHeight * 0.6) shell.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const heading = document.querySelector('#join .step-title');
    if (heading) heading.focus({ preventScroll: true });
  };

  function startOver() {
    // First click asks, second click clears (so a filled form is never wiped by accident).
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    clearDraft();
    setForm({ ...EMPTY_FORM });
    setSelMem('');
    setMemError('');
    setErrors({});
    setStep(1);
  }

  // One question covers everyone: the university choice also sets atUoA and clears answers that no longer apply.
  function chooseUniversity(value) {
    setForm(f => applyUniversity(f, value));
    setErrors(prev => (prev.university || prev.otherUni ? { ...prev, university: undefined, otherUni: undefined } : prev));
  }

  // A new programme can use different stages (Parts, Stages or years): the year is kept only if it still fits.
  function chooseProgramme(value) {
    setForm(f => applyProgramme(f, value));
    setErrors(prev => (prev.field ? { ...prev, field: undefined } : prev));
  }

  function setField(key, value) {
    setForm(f => ({ ...f, [key]: value }));
    // A field that had an error is cleared as soon as the person starts fixing it.
    setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  // Validate one field when the person leaves it, so mistakes show up before "Continue".
  function checkEmailOnBlur() {
    if (form.email.trim() && !isValidEmail(form.email)) {
      setErrors(prev => ({ ...prev, email: validateDetails(form).email }));
    }
  }

  // Membership is an explicit choice (nothing is pre-selected), so nobody pays by accident.
  function continueFromMembership() {
    if (!selMem) {
      setMemError('Choose Full or Social to continue.');
      setTimeout(() => { const msg = document.getElementById('err-mem'); if (msg) msg.focus(); }, 0);
      return;
    }
    setStep(2);
  }

  function continueFromDetails() {
    const errs = validateDetails(form);
    setErrors(errs);
    const keys = Object.keys(errs);
    if (keys.length) {
      toast.error(keys.length === 1 ? 'One field needs your attention.' : `${keys.length} fields need your attention.`);
      const el = document.getElementById(FIELD_IDS[keys[0]]);
      if (el) el.focus();
      return;
    }
    setStep(3);
  }

  async function handleSubmit() {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      await submitForm();
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  async function submitForm() {
    const isFull = selMem === 'full';
    let payment = null;

    if (isFull) {
      if (!(stripeRef.current && cardElRefs.current.number)) {
        setCardError('Stripe failed to load. Check your internet connection or ad blocker.');
        return;
      }
      if (!form.cardholderName.trim()) {
        setCardError('Enter the name on the card.');
        const el = document.getElementById('join-cardholderName');
        if (el) el.focus();
        return;
      }
      setCardError('');
      payment = {
        stripe: stripeRef.current,
        card: cardElRefs.current.number,
        name: form.cardholderName.trim(),
        supportEmail: SITE.email,
      };
    }

    const answers = { ...buildSignupPayload(form, selMem), website: trap };
    lastSubmission.current = submissionFor(answers, lastSubmission.current);
    const data = { ...answers, submissionId: lastSubmission.current.id };
    const result = await completeSignup(data, { url: SITE.sheetsUrl, payment });

    if (result.paymentError) {
      setCardError(result.paymentError);
      return;
    }
    const saved = result.status === 'saved';

    // Nothing was charged, so stay here with the answers in place and say what happened.
    if (!saved && !isFull) {
      setSubmitError(result.status === 'refused' && result.error
        ? `${result.error} Nothing was saved. Email ${SITE.email} if this keeps happening.`
        : `We couldn't reach our member list, so you're not signed up yet. Try again in a minute, or email ${SITE.email}.`);
      return;
    }

    clearDraft();
    lastSubmission.current = null;
    const confirmHint = saved && form.promoOptIn ? ' To get event emails, press the confirm button in that email.' : '';
    onSuccess(data.email, successNote(selMem, result.paymentIntentId, saved, SITE.email) + confirmHint, saved);
    // Back to a blank step 1 behind the success dialog. This doesn't count as the person changing step, so the
    // focus stays in the dialog and the page doesn't scroll.
    lastStep.current = 1;
    stepChanged.current = false;
    setStep(1);
    setSelMem('');
    setMemError('');
    setErrors({});
    setForm({ ...EMPTY_FORM });
  }

  const helpRow = withReset => (
    <div className="form-help-row">
      <span>Questions? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a></span>
      {withReset && <button type="button" className="link-btn" disabled={submitting} onClick={startOver}>{confirmReset ? 'Click again to clear the form' : 'Start over'}</button>}
    </div>
  );

  return (
    <section id="join" className="join t-tint">
      <div className="lattice" aria-hidden="true" />
      <div className="join-wrap">
        <div className="join-side">
        <motion.div
          className="join-head"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="sec-h">Join ALSA</h2>
          <p>
            Full membership is {FULL_PRICE}, from the day you pay until 31 December. Social is free.
            Three short steps and you're a member. Questions first? <a href="#faq">Read the FAQ</a>.
          </p>
        </motion.div>
        <figure className="join-photo">
          <LazyImg src={joinPhoto} alt="ALSA members holding the Sri Lankan flag" />
        </figure>
        </div>

        <motion.div
          className="form-shell"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="form-progress" role="progressbar" aria-label="Membership form progress" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step}>
            <motion.div
              className="form-prog-bar"
              style={{ width: '100%', transformOrigin: 'left center' }}
              initial={false}
              animate={{ scaleX: PROG[step] }}
              transition={{ duration: 0.42, ease: [0.77, 0, 0.175, 1] }}
            />
          </div>

          <div className="form-body">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <MembershipStep
                  key="s1"
                  membership={selMem}
                  onChoose={id => { setSelMem(id); setMemError(''); }}
                  error={memError}
                  helpRow={helpRow(false)}
                  onSubmit={continueFromMembership}
                  onShown={focusStepHeading}
                />
              )}
              {step === 2 && (
                <DetailsStep
                  key="s2"
                  form={form}
                  errors={errors}
                  setField={setField}
                  onUniversity={chooseUniversity}
                  onProgramme={chooseProgramme}
                  onEmailBlur={checkEmailOnBlur}
                  isSocial={selMem === 'social'}
                  trap={trap}
                  setTrap={setTrap}
                  helpRow={helpRow(true)}
                  onBack={() => setStep(1)}
                  onSubmit={continueFromDetails}
                  onShown={focusStepHeading}
                />
              )}
              {step === 3 && (
                <PaymentStep
                  key="s3"
                  form={form}
                  setField={setField}
                  membership={selMem}
                  card={card}
                  submitting={submitting}
                  submitError={submitError}
                  goTo={setStep}
                  helpRow={helpRow(true)}
                  onSubmit={handleSubmit}
                  onShown={focusStepHeading}
                />
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
