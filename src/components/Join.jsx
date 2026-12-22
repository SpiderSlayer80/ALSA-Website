// Join — 3-step membership registration form.
//   Step 1: Choose Full ($10/yr via Stripe) or Social (free). Price and perks come first,
//           so nobody hands over personal details before knowing what it costs.
//   Step 2: Personal details, with an inline error under each field that needs fixing.
//   Step 3: Payment (Stripe card element) or free confirmation.
// On submit, data goes to the Apps Script endpoint and the success Modal is triggered via onSuccess().
// The rules (required fields, the payload, paying and sending, the draft) are in src/utils/joinForm.js;
// the Stripe card fields are src/hooks/useStripeCard.js. This file is the steps and their markup.
import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SITE, MEMBERSHIP_TIERS, UNIVERSITIES, STUDY_YEARS, FIELDS_OF_STUDY } from '../data/site';
import { NOT_LISTED, stageQuestion } from '../data/uoaProgrammes';
import { useToast } from '../context/ToastContext';
import useStripeCard from '../hooks/useStripeCard';
import PrivacyNote from './PrivacyNote';
import { resendPending } from '../utils/submit';
import { LockIcon, ArrowRightIcon, ArrowLeftIcon } from './icons';
import lionFace from '../Logos/logo lion face.png?w=180';
import joinPhoto from '../Photos/IMG_2102.JPG?w=900'; // ?w: resized WebP at build (vite.config.js)
import LazyImg from './LazyImg';
import ProgrammePicker from './ProgrammePicker';
import { isValidEmail } from '../utils/validation';
import {
  ANOTHER_UNI, EMPTY_FORM, FIELD_IDS, gradYearChoices, stagesOf, validateDetails,
  applyUniversity, applyProgramme, buildSignupPayload, submissionFor, completeSignup, loadDraft, saveDraft, clearDraft, successNote,
} from '../utils/joinForm';

const GRAD_YEARS = gradYearChoices();

// Maps step number → how much of the progress bar is filled (animated with scaleX, so layout is untouched).
const PROG = { 1: 0.33, 2: 0.66, 3: 1 };

const stepVariants = {
  enter: { opacity: 0, x: 30 },
  center: { opacity: 1, x: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: -30, transition: { duration: 0.3 } },
};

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
  const { stripeRef, cardElRefs, setNumberRef, setExpiryRef, setCvcRef, cardError, setCardError, cardComplete } = useStripeCard();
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

  const errProps = key => (errors[key] ? { 'aria-invalid': true, 'aria-describedby': `err-${key}` } : {});
  const fieldError = name => (errors[name] ? <div className="fg-err" id={`err-${name}`} role="alert">{errors[name]}</div> : null);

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

  const isSocial = selMem === 'social';
  const chosenTier = MEMBERSHIP_TIERS.find(tier => tier.id === selMem);
  const cardReady = cardComplete && form.cardholderName.trim().length > 0;
  const payBlocked = submitting || (!isSocial && !cardReady);

  const helpRow = withReset => (
    <div className="form-help-row">
      <span>Questions? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a></span>
      {withReset && <button type="button" className="link-btn" disabled={submitting} onClick={startOver}>{confirmReset ? 'Click again to clear the form' : 'Start over'}</button>}
    </div>
  );
  const fullTier = MEMBERSHIP_TIERS.find(t => t.id === 'full');
  const priceLine = fullTier ? `${fullTier.pricePrefix || ''}${fullTier.price}${fullTier.period}` : '';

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
            Full membership is {priceLine}; Social is free. Three short steps and you're a
            member. Questions first? <a href="#faq">Read the FAQ</a>.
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
                <motion.form key="s1" noValidate onSubmit={e => { e.preventDefault(); continueFromMembership(); }} variants={stepVariants} initial="enter" animate="center" exit="exit" onAnimationComplete={def => { if (def === 'center') focusStepHeading(); }}>
                  <div className="step-label">Step 1 of 3</div>
                  <div className="step-title" tabIndex={-1}>Choose a membership</div>
                  <div className="mem-grid" role="radiogroup" aria-label="Membership type">
                    {MEMBERSHIP_TIERS.map(tier => (
                      <motion.label
                        key={tier.id}
                        className={`mem-card ${selMem === tier.id ? 'chosen' : ''}`}
                        whileHover={{ y: -2 }}
                      >
                        <input
                          type="radio"
                          name="mem"
                          value={tier.id}
                          checked={selMem === tier.id}
                          onChange={() => { setSelMem(tier.id); setMemError(''); }}
                        />
                        <div className={`mem-badge ${tier.badgeClass}`}>{tier.badge}</div>
                        <div className="mem-price">
                          {tier.pricePrefix && <sup>{tier.pricePrefix}</sup>}
                          {tier.price}
                          <span className="per">{tier.period}</span>
                        </div>
                        <ul className="mem-perks">
                          {tier.perks.map(perk => <li key={perk}>{perk}</li>)}
                        </ul>
                      </motion.label>
                    ))}
                  </div>
                  {memError && <div className="fg-err" id="err-mem" role="alert" tabIndex={-1}>{memError}</div>}
                  <p className="form-note">
                    Changed your mind after paying? Email {SITE.email} within 14 days and we'll refund the $10, as long as you haven't been to a members-only event yet.
                  </p>
                  <div className="form-nav">
                    <motion.button className="btn-next" type="submit" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                      Continue <ArrowRightIcon />
                    </motion.button>
                  </div>
                  {helpRow(false)}
                </motion.form>
              )}

              {step === 2 && (
                <motion.form key="s2" noValidate onSubmit={e => { e.preventDefault(); continueFromDetails(); }} variants={stepVariants} initial="enter" animate="center" exit="exit" onAnimationComplete={def => { if (def === 'center') focusStepHeading(); }}>
                  <div className="step-label">Step 2 of 3</div>
                  <div className="step-title" tabIndex={-1}>Your details</div>
                  <div className="fgrid">
                    <div className="fg">
                      <label htmlFor="join-firstName">First name *</label>
                      <input id="join-firstName" autoComplete="given-name" maxLength={60} type="text" placeholder="e.g. Amara" value={form.firstName} onChange={e => setField('firstName', e.target.value)} {...errProps('firstName')} />
                      {fieldError('firstName')}
                    </div>
                    <div className="fg">
                      <label htmlFor="join-lastName">Last name *</label>
                      <input id="join-lastName" autoComplete="family-name" maxLength={60} type="text" placeholder="e.g. Silva" value={form.lastName} onChange={e => setField('lastName', e.target.value)} {...errProps('lastName')} />
                      {fieldError('lastName')}
                    </div>
                    <div className="fg">
                      <label htmlFor="join-email">Email address *</label>
                      <input id="join-email" autoComplete="email" maxLength={254} type="email" placeholder="you@example.com" value={form.email} onChange={e => setField('email', e.target.value)} onBlur={checkEmailOnBlur} {...errProps('email')} />
                      {fieldError('email')}
                    </div>
                    <div className="fg">
                      <label htmlFor="join-phone">Phone number</label>
                      <input id="join-phone" autoComplete="tel" maxLength={20} type="tel" placeholder="+64 21 000 0000" value={form.phone} onChange={e => setField('phone', e.target.value)} />
                    </div>
                    <div className="fg full">
                      <label htmlFor="join-university">Where do you study? *</label>
                      <select id="join-university" value={form.university} onChange={e => chooseUniversity(e.target.value)} {...errProps('university')}>
                        <option value="">Select your university</option>
                        {UNIVERSITIES.map(u => <option key={u}>{u}</option>)}
                      </select>
                      {fieldError('university')}
                      {!errors.university && <div className="fg-help">Not sure what to pick? Read the <a href="#faq">FAQ</a>.</div>}
                    </div>

                    {form.atUoA === 'Yes' && <>
                      <div className="fg">
                        <label htmlFor="join-upi">UPI *<span className="fg-hint"> your UoA login, e.g. lbal981</span></label>
                        <input id="join-upi" maxLength={12} type="text" placeholder="e.g. lbal981" value={form.upi} onChange={e => setField('upi', e.target.value)} {...errProps('upi')} />
                        {fieldError('upi')}
                      </div>
                      <div className="fg">
                        <label htmlFor="join-universityId">Student ID <span className="fg-hint">(optional)</span></label>
                        <input id="join-universityId" maxLength={20} type="text" placeholder="e.g. 123456789" value={form.universityId} onChange={e => setField('universityId', e.target.value)} />
                      </div>
                    </>}

                    {form.university === ANOTHER_UNI && <>
                      <div className="fg">
                        <label htmlFor="join-otherUni">Which university? *</label>
                        <input id="join-otherUni" maxLength={80} type="text" autoComplete="organization" value={form.otherUni} onChange={e => setField('otherUni', e.target.value)} {...errProps('otherUni')} />
                        {fieldError('otherUni')}
                      </div>
                      <div className="fg">
                        <label htmlFor="join-universityId-2">Student ID <span className="fg-hint">(optional)</span></label>
                        <input id="join-universityId-2" maxLength={20} type="text" placeholder="Student ID number" value={form.universityId} onChange={e => setField('universityId', e.target.value)} />
                      </div>
                    </>}

                    {form.atUoA === 'Yes' && <>
                      <div className="fg full">
                        <label htmlFor="join-field">What are you studying? *</label>
                        <ProgrammePicker
                          id="join-field"
                          value={form.field}
                          onChange={chooseProgramme}
                          invalid={!!errors.field}
                          describedBy={errors.field ? 'err-field' : 'join-field-help'}
                        />
                        {fieldError('field')}
                        {!errors.field && <div className="fg-help" id="join-field-help">Search every University of Auckland programme. Short forms like BCom or LLB work too.</div>}
                      </div>
                      {form.field === NOT_LISTED && (
                        <div className="fg full">
                          <label htmlFor="join-otherProgramme">Programme name *</label>
                          <input id="join-otherProgramme" maxLength={80} type="text" value={form.otherProgramme} onChange={e => setField('otherProgramme', e.target.value)} {...errProps('otherProgramme')} />
                          {fieldError('otherProgramme')}
                        </div>
                      )}
                      <div className="fg">
                        <label htmlFor="join-year">{stageQuestion(stagesOf(form).term)} *</label>
                        <select id="join-year" value={form.year} onChange={e => setField('year', e.target.value)} disabled={!form.field} {...errProps('year')}>
                          <option value="">{form.field ? `Select ${{ Part: 'a Part', Stage: 'a Stage' }[stagesOf(form).term] || 'a year'}` : 'Choose your programme first'}</option>
                          {stagesOf(form).options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                        {fieldError('year')}
                      </div>
                      <div className="fg">
                        <label htmlFor="join-gradYear">Graduation year *</label>
                        <select id="join-gradYear" value={form.gradYear} onChange={e => setField('gradYear', e.target.value)} {...errProps('gradYear')} aria-describedby={errors.gradYear ? 'err-gradYear' : 'join-gradYear-help'}>
                          <option value="">Select year</option>
                          <optgroup label="Graduating">
                            {GRAD_YEARS.ahead.map(y => <option key={y}>{y}</option>)}
                          </optgroup>
                          <optgroup label="Already graduated">
                            {GRAD_YEARS.past.map(y => <option key={y}>{y}</option>)}
                          </optgroup>
                        </select>
                        {fieldError('gradYear')}
                        {!errors.gradYear && <div className="fg-help" id="join-gradYear-help">The year you finish your programme, or finished it.</div>}
                      </div>
                    </>}

                    {form.atUoA === 'No' && <details className="fg-more"><summary>A few optional details</summary><div className="fgrid fg-more-grid">
                      <div className="fg">
                        <label htmlFor="join-field">What are you studying?</label>
                        <select id="join-field" value={form.field} onChange={e => setField('field', e.target.value)}>
                          <option value="">Select field</option>
                          {FIELDS_OF_STUDY.map(f => <option key={f}>{f}</option>)}
                        </select>
                      </div>
                      <div className="fg">
                        <label htmlFor="join-year">Year of study</label>
                        <select id="join-year" value={form.year} onChange={e => setField('year', e.target.value)}>
                          <option value="">Select year</option>
                          {STUDY_YEARS.map(y => <option key={y}>{y}</option>)}
                        </select>
                      </div>
                    </div></details>}

                    <div className="fg full">
                      <label className="promo-optin">
                        <input
                          type="checkbox"
                          checked={form.promoOptIn}
                          onChange={e => setField('promoOptIn', e.target.checked)}
                        />
                        <span className="promo-optin-box" aria-hidden="true">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                        <span className="promo-optin-copy">
                          <span className="promo-optin-title">Email me when a new event is announced</span>
                          <span className="promo-optin-sub">Only for new events. You confirm by email first, and can unsubscribe any time.</span>
                        </span>
                      </label>
                    </div>
                  </div>
                  <input className="hp-field" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={e => setTrap(e.target.value)} />
                  <PrivacyNote form="join" />
                  <div className="form-nav">
                    <button type="button" className="btn-back" onClick={() => setStep(1)}><ArrowLeftIcon /> Back</button>
                    <motion.button className="btn-next" type="submit" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                      {isSocial ? 'Review and confirm' : 'Continue to payment'} <ArrowRightIcon />
                    </motion.button>
                  </div>
                  {helpRow(true)}
                </motion.form>
              )}

              {step === 3 && (
                <motion.form key="s3" noValidate onSubmit={e => { e.preventDefault(); handleSubmit(); }} variants={stepVariants} initial="enter" animate="center" exit="exit" onAnimationComplete={def => { if (def === 'center') focusStepHeading(); }}>
                  <div className="step-label">Step 3 of 3</div>
                  <div className="step-title" tabIndex={-1}>{isSocial ? 'Check and confirm' : 'Check and pay'}</div>
                  <dl className="review-box">
                    <div><dt>Membership</dt><dd>{isSocial ? 'Social, free' : 'Full, NZD $10 for the year'} <button type="button" className="link-btn" disabled={submitting} onClick={() => setStep(1)}>Edit</button></dd></div>
                    <div><dt>Name</dt><dd>{`${form.firstName} ${form.lastName}`.trim()} <button type="button" className="link-btn" disabled={submitting} onClick={() => setStep(2)}>Edit</button></dd></div>
                    <div><dt>Email</dt><dd>{form.email} <button type="button" className="link-btn" disabled={submitting} onClick={() => setStep(2)}>Edit</button></dd></div>
                    <div><dt>Studying at</dt><dd>{form.university === ANOTHER_UNI ? form.otherUni.trim() : form.university}{form.year ? `, ${form.year}` : ''} <button type="button" className="link-btn" disabled={submitting} onClick={() => setStep(2)}>Edit</button></dd></div>
                    {form.atUoA === 'Yes' && <div><dt>Programme</dt><dd>{form.field === NOT_LISTED ? form.otherProgramme.trim() : form.field} <button type="button" className="link-btn" disabled={submitting} onClick={() => setStep(2)}>Edit</button></dd></div>}
                    {form.atUoA === 'Yes' && <div><dt>Graduating</dt><dd>{form.gradYear} <button type="button" className="link-btn" disabled={submitting} onClick={() => setStep(2)}>Edit</button></dd></div>}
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
                          <div className="olabel">ALSA Full membership, {new Date().getFullYear()}</div>
                          <div className="osub">Every event, member discounts and an AGM vote</div>
                        </div>
                        <div className="order-amt">NZD $10</div>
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
                          <div ref={setNumberRef} className="stripe-field" />
                        </div>
                        <div className="fg" role="group" aria-labelledby="lbl-card-expiry">
                          <span className="fg-lbl" id="lbl-card-expiry">Expiry *</span>
                          <div ref={setExpiryRef} className="stripe-field" />
                        </div>
                        <div className="fg" role="group" aria-labelledby="lbl-card-cvc">
                          <span className="fg-lbl" id="lbl-card-cvc">CVC *</span>
                          <div ref={setCvcRef} className="stripe-field" />
                        </div>
                      </div>
                      <div id="card-errors" role="alert" aria-live="polite">{cardError}</div>
                      <p className="form-note">
                        Refunds: email {SITE.email} within 14 days of paying, before your first members-only event.
                      </p>
                    </>
                  )}

                  {!isSocial && !cardReady && <p className="form-note" id="pay-hint">Fill in the name and card details and the Pay button will switch on.</p>}
                  {submitError && <div className="fg-err cf-fail" role="alert">{submitError}</div>}
                  <div className="form-nav" style={{ marginTop: '28px' }}>
                    <button type="button" className="btn-back" disabled={submitting} onClick={() => setStep(2)}><ArrowLeftIcon /> Back</button>
                    <motion.button
                      className={`btn-next ${!isSocial ? 'btn-pay' : ''}`}
                      type="submit"
                      disabled={payBlocked}
                      aria-describedby={!isSocial && !cardReady ? 'pay-hint' : undefined}
                      whileHover={{ scale: submitting ? 1 : 1.02 }}
                      whileTap={{ scale: submitting ? 1 : 0.97 }}
                    >
                      {submitting ? 'Processing…' : <>{isSocial ? 'Confirm and join free' : 'Pay NZD $10'} <ArrowRightIcon /></>}
                    </motion.button>
                  </div>
                  {helpRow(true)}
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
