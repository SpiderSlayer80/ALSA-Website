// Join — 3-step membership registration form.
//   Step 1: Choose Full ($10/yr via Stripe) or Social (free). Price and perks come first,
//           so nobody hands over personal details before knowing what it costs.
//   Step 2: Personal details, with an inline error under each field that needs fixing.
//   Step 3: Payment (Stripe card element) or free confirmation.
// On submit, data goes to the Apps Script endpoint and the success Modal is triggered via onSuccess().
// A small non-sensitive draft (name, email, university, membership) is kept in sessionStorage so a
// refresh mid-form does not lose it. Phone, student ID, UPI and card details are never stored.
import { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SITE, MEMBERSHIP_TIERS, UNIVERSITIES, STUDY_YEARS, FIELDS_OF_STUDY } from '../data/site';
import { useToast } from '../context/ToastContext';
import { LockIcon, ArrowRightIcon, ArrowLeftIcon } from './icons';
import lionFace from '../Logos/logo lion face.png?w=180';
import joinPhoto from '../Photos/IMG_2102.JPG?w=900'; // ?w: resized WebP at build (vite.config.js)
import LazyImg from './LazyImg';
import ProgrammePicker, { NOT_LISTED, isProgrammeChoice } from './ProgrammePicker';
import { stagesFor, stageQuestion } from '../data/uoaProgrammes';

// Where a UoA student is in their programme, in its own words (Part II, Stage I, Year 3...).
const stagesOf = form => stagesFor(form.field === NOT_LISTED ? '' : form.field);

// Maps step number → how much of the progress bar is filled (animated with scaleX, so layout is untouched).
const PROG = { 1: 0.33, 2: 0.66, 3: 1 };

const stepVariants = {
  enter: { opacity: 0, x: 30 },
  center: { opacity: 1, x: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: -30, transition: { duration: 0.3 } },
};

const EMPTY_FORM = {
  firstName: '', lastName: '', email: '', phone: '',
  atUoA: '',           // 'Yes' | 'No'
  upi: '',             // UoA only
  universityId: '',
  university: '',      // one of UNIVERSITIES
  otherUni: '',        // typed name when 'Another university' is chosen
  field: '',          // UoA: a programme from the picker (or NOT_LISTED); others: a broad field
  otherProgramme: '', // typed when the programme isn't listed
  year: '',
  gradYear: '',        // UoA only, required
  continuing2027: '',  // 'Yes' | 'No' (stored under this column name; asked as "next year")
  cardholderName: '',  // shown only on step 3
  promoOptIn: false,   // opt-in to event announcement emails
};

const UOA = UNIVERSITIES[0];
const ANOTHER_UNI = UNIVERSITIES[1];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DRAFT_KEY = 'alsaJoinDraft';
const DRAFT_FIELDS = ['firstName', 'lastName', 'email', 'atUoA', 'university', 'otherUni', 'field', 'otherProgramme', 'year', 'gradYear', 'promoOptIn'];

// Control ids, so the first invalid field can be focused after a failed "Continue".
const FIELD_IDS = {
  firstName: 'join-firstName',
  lastName: 'join-lastName',
  email: 'join-email',
  university: 'join-university',
  otherUni: 'join-otherUni',
  upi: 'join-upi',
  field: 'join-field',
  otherProgramme: 'join-otherProgramme',
  year: 'join-year',
  gradYear: 'join-gradYear',
};

// Graduation year choices: this year and the next eight first, then recent past years for alumni.
const THIS_YEAR = new Date().getFullYear();
const GRAD_YEARS_AHEAD = Array.from({ length: 9 }, (_, i) => String(THIS_YEAR + i));
const GRAD_YEARS_PAST = Array.from({ length: 6 }, (_, i) => String(THIS_YEAR - 1 - i));

function loadDraft() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return {};
    // a draft saved before the university options changed: drop the stale choice
    if (raw.university && !UNIVERSITIES.includes(raw.university)) { delete raw.university; delete raw.atUoA; }
    return raw;
  } catch (_) {
    return {};
  }
}

function validateDetails(form) {
  const e = {};
  if (!form.firstName.trim()) e.firstName = 'Enter your first name.';
  if (!form.lastName.trim()) e.lastName = 'Enter your last name.';
  if (!form.email.trim()) e.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(form.email.trim())) e.email = 'That email doesn\'t look right. Check for a missing @ or dot.';
  if (!form.university) e.university = 'Choose where you study.';
  else if (form.university === ANOTHER_UNI && !form.otherUni.trim()) e.otherUni = 'Tell us which university.';
  if (form.atUoA === 'Yes') {
    if (!form.upi.trim()) e.upi = 'Enter your UPI, for example lbal981.';
    else if (!/^[a-z]+\d+$/i.test(form.upi.trim())) e.upi = 'A UPI is a few letters then numbers, like lbal981. Check it for typos.';
    if (!form.field || !isProgrammeChoice(form.field)) e.field = 'Choose your programme from the list. Not there? Pick "My programme isn\'t listed".';
    else if (form.field === NOT_LISTED && !form.otherProgramme.trim()) e.otherProgramme = 'Type the name of your programme.';
    const st = stagesOf(form);
    if (!form.year || !st.options.some(o => o.value === form.year)) {
      e.year = st.term === 'Part' ? 'Choose which Part you are in.' : st.term === 'Stage' ? 'Choose which Stage you are in.' : 'Choose which year you are in.';
    }
    if (!form.gradYear) e.gradYear = 'Choose the year you expect to graduate.';
  }
  return e;
}

// Stripe's own card messages ("Your card number is incomplete.") are already plain language and
// are shown as they are. Our own technical failures are replaced with something a person can act on.
function friendlyCardError(message) {
  return `${message}`.startsWith('Card mount failed') ||
    `${message}`.startsWith('Stripe init failed') ||
    `${message}`.startsWith('Payment error') ||
    `${message}`.startsWith('Stripe failed to load')
    ? `The secure card form couldn't load. Refresh the page and try again, or email ${SITE.email} and we'll sort it out.`
    : message;
}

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
  const [cardError, setCardErrorRaw] = useState('');
  const setCardError = msg => setCardErrorRaw(msg ? friendlyCardError(msg) : '');
  const [submitting, setSubmitting] = useState(false);
  const [cardDone, setCardDone] = useState({ cardNumber: false, cardExpiry: false, cardCvc: false });
  const firstRender = useRef(true);

  const stripeRef = useRef(null);
  // Three Stripe elements — once you mount cardNumber, expiry/cvc are linked
  // automatically and confirmCardPayment only needs the cardNumber reference.
  const cardElRefs = useRef({ number: null, expiry: null, cvc: null });
  const mountedRefs = useRef({ number: false, expiry: false, cvc: false });
  const divRefs = useRef({ number: null, expiry: null, cvc: null });

  // Keep the draft up to date (non-sensitive fields only).
  useEffect(() => {
    try {
      const fields = {};
      DRAFT_FIELDS.forEach(k => { fields[k] = form[k]; });
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step: Math.min(step, 2), selMem, fields }));
    } catch (_) {}
  }, [form, step, selMem]);

  // Stable callback refs — must NOT be recreated each render, or React will
  // invoke them with (null) → (newNode) every render, unmounting the Stripe
  // iframe and losing every keystroke the user typed.
  const makeMountRef = key => node => {
    divRefs.current[key] = node;
    if (!node) {
      if (mountedRefs.current[key] && cardElRefs.current[key]) {
        try { cardElRefs.current[key].unmount(); } catch (_) {}
        mountedRefs.current[key] = false;
      }
      return;
    }
    if (cardElRefs.current[key] && !mountedRefs.current[key]) {
      try {
        cardElRefs.current[key].mount(node);
        mountedRefs.current[key] = true;
      } catch (err) {
        setCardError(`Card mount failed: ${err.message}`);
      }
    }
  };

  const setNumberRef = useCallback(makeMountRef('number'), []);
  const setExpiryRef = useCallback(makeMountRef('expiry'), []);
  const setCvcRef = useCallback(makeMountRef('cvc'), []);

  // Initialize Stripe once — Stripe.js loads from a <script> tag in index.html,
  // so we poll briefly in case the script hasn't finished loading on first render.
  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const init = () => {
      if (cancelled) return;
      if (typeof window.Stripe !== 'function') {
        if (attempts++ < 50) return setTimeout(init, 100);
        setCardError('Stripe failed to load. Check your internet connection or ad blocker.');
        return;
      }
      try {
        if (!SITE.stripeKey || SITE.stripeKey.includes('YOUR_KEY')) {
          setCardError('Stripe publishable key is not configured.');
          return;
        }
        stripeRef.current = window.Stripe(SITE.stripeKey);
        const elements = stripeRef.current.elements({
          fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Figtree:wght@500' }],
        });
        // matches the site's body font, ink and placeholder colours
        const style = {
          base: {
            fontFamily: 'Figtree, system-ui, sans-serif',
            fontSize: '16px',
            fontWeight: '500',
            color: '#0a1230',
            iconColor: '#0d2660',
            '::placeholder': { color: '#5d6784' },
          },
          invalid: { color: '#b3261e', iconColor: '#b3261e' },
        };
        cardElRefs.current.number = elements.create('cardNumber', { style, showIcon: true });
        cardElRefs.current.expiry = elements.create('cardExpiry', { style });
        cardElRefs.current.cvc    = elements.create('cardCvc',    { style });
        // Surface validation errors from any of the three fields, and clear
        // them when the field becomes valid — otherwise an "incomplete" error
        // shown mid-typing persists even after the full number is entered.
        const onChange = e => {
          setCardError(e.error ? e.error.message : '');
          setCardDone(d => ({ ...d, [e.elementType]: !!e.complete }));
        };
        cardElRefs.current.number.on('change', onChange);
        cardElRefs.current.expiry.on('change', onChange);
        cardElRefs.current.cvc.on('change',    onChange);

        // Mount any divs that already exist (rare — only if Stripe was slow)
        for (const key of ['number', 'expiry', 'cvc']) {
          if (divRefs.current[key] && !mountedRefs.current[key]) {
            try {
              cardElRefs.current[key].mount(divRefs.current[key]);
              mountedRefs.current[key] = true;
            } catch (_) {}
          }
        }
      } catch (err) {
        setCardError(`Stripe init failed: ${err.message}`);
      }
    };
    init();
    return () => { cancelled = true; };
  }, []);

  // After the person moves to another step, put keyboard and screen-reader focus on the new
  // step's heading. The new step only exists once the old one has animated out, so the focus
  // call waits for the new step's entrance to finish (onAnimationComplete below).
  const stepChanged = useRef(false);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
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
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) {}
    setForm({ ...EMPTY_FORM });
    setSelMem('');
    setMemError('');
    setErrors({});
    setStep(1);
  }

  // One question covers everyone. Choosing the University of Auckland reveals the UPI field; the
  // old yes/no answer (atUoA) is still derived from the choice, so the saved columns do not change.
  function chooseUniversity(value) {
    setForm(f => {
      const atUoA = value ? (value === UOA ? 'Yes' : 'No') : '';
      // UoA and other students answer different study questions, so switching clears them
      const study = atUoA !== f.atUoA ? { field: '', otherProgramme: '', year: '', gradYear: '' } : {};
      return { ...f, ...study, university: value, atUoA };
    });
    setErrors(prev => (prev.university || prev.otherUni ? { ...prev, university: undefined, otherUni: undefined } : prev));
  }

  // A new programme can use different stages (Parts, Stages or years): keep the answer only if it still fits.
  function chooseProgramme(value) {
    setForm(f => {
      const next = { ...f, field: value };
      if (f.year && !stagesOf(next).options.some(o => o.value === f.year)) next.year = '';
      return next;
    });
    setErrors(prev => (prev.field ? { ...prev, field: undefined } : prev));
  }

  function setField(key, value) {
    setForm(f => ({ ...f, [key]: value }));
    // A field that had an error is cleared as soon as the person starts fixing it.
    setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  // Validate one field when the person leaves it, so mistakes show up before "Continue".
  function checkEmailOnBlur() {
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) {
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
    setSubmitting(true);
    const isUoA = form.atUoA === 'Yes';
    const paid = selMem === 'full' ? 'Yes (via website)' : 'Social (Free)';
    const data = {
      // ── Sheet columns (match "Form responses 1" exactly) ──────────────────
      timestamp:      new Date().toLocaleString('en-NZ'),
      firstName:      form.firstName.trim(),
      lastName:       form.lastName.trim(),
      email:          form.email.trim(),
      atUoA:          form.atUoA,
      // UoA-specific columns (cols 6-11)
      upi:            isUoA ? form.upi           : '',
      universityId:   isUoA ? form.universityId  : '',
      fieldUoA:       isUoA ? (form.field === NOT_LISTED ? form.otherProgramme.trim() : form.field) : '',
      yearUoA:        isUoA ? form.year          : '',
      continuing2027: isUoA && form.gradYear ? (Number(form.gradYear) > THIS_YEAR ? 'Yes' : 'No') : '', // still a student next year
      gradYear:       isUoA ? form.gradYear      : '',
      paidUoA:        isUoA ? paid               : '',
      // Non-UoA columns (cols 12-16)
      universityOther: !isUoA ? (form.university === ANOTHER_UNI ? form.otherUni.trim() : form.university) : '',
      universityIdOther: !isUoA ? form.universityId : '',
      fieldOther:     !isUoA ? form.field        : '',
      yearOther:      !isUoA ? form.year         : '',
      paidOther:      !isUoA ? paid              : '',
      // Extra
      phone:          form.phone,
      membership:     selMem === 'full' ? 'Full Member' : 'Social Member',
      promoOptIn:     form.promoOptIn ? 'Yes' : 'No',
    };

    if (selMem === 'full' && !(stripeRef.current && cardElRefs.current.number)) {
      setCardError('Stripe failed to load. Check your internet connection or ad blocker.');
      setSubmitting(false);
      return;
    }

    if (selMem === 'full' && stripeRef.current && cardElRefs.current.number) {
      if (!form.cardholderName.trim()) {
        setCardError('Enter the name on the card.');
        setSubmitting(false);
        const el = document.getElementById('join-cardholderName');
        if (el) el.focus();
        return;
      }
      try {
        // Step 1: create a PaymentIntent on the server
        const intentRes = await fetch('/api/create-payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email }),
        });
        // Never render the raw response body — surface a friendly message and
        // let the server logs hold the details.
        let intentBody = null;
        try { intentBody = await intentRes.json(); } catch (_) {}
        if (!intentRes.ok || !intentBody?.clientSecret) {
          setCardError(intentBody?.error || 'The payment didn\'t start and nothing was charged. Try again in a minute.');
          setSubmitting(false);
          return;
        }
        const { clientSecret } = intentBody;

        // Step 2: confirm the card payment — this is what actually charges the card.
        // Passing the cardNumber element automatically pulls expiry + cvc data too.
        const { paymentIntent, error } = await stripeRef.current.confirmCardPayment(clientSecret, {
          payment_method: {
            card: cardElRefs.current.number,
            billing_details: { name: form.cardholderName.trim(), email: data.email },
          },
        });
        if (error) {
          setCardError(error.message);
          setSubmitting(false);
          return;
        }
        data.paymentStatus = 'Paid';
        data.stripePaymentIntentId = paymentIntent.id;
      } catch (err) {
        setCardError(`Payment error: ${err.message}`);
        setSubmitting(false);
        return;
      }
    }

    // Send to Google Sheets via Apps Script web app (fire-and-forget, no-cors)
    let saved = true;
    if (SITE.sheetsUrl) {
      try {
        await fetch(SITE.sheetsUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      } catch (_) { saved = false; }
    }

    // Keep a minimal local receipt only — no phone numbers or student IDs in
    // localStorage, especially on shared university computers.
    try {
      const receipts = JSON.parse(localStorage.getItem('alsaReceipts') || '[]');
      receipts.push({
        timestamp: data.timestamp,
        email: data.email,
        membership: data.membership,
        paymentRef: data.stripePaymentIntentId || '',
      });
      localStorage.setItem('alsaReceipts', JSON.stringify(receipts));
    } catch (_) {}
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) {}

    setSubmitting(false);
    const payNote = selMem === 'full'
      ? `Your NZD $10 payment went through${data.stripePaymentIntentId ? ` (Stripe ref ${data.stripePaymentIntentId})` : ''}. The receipt is on its way to your inbox.`
      : 'Social membership is free, so there is nothing to pay.';
    onSuccess(
      data.email,
      saved ? payNote : `${payNote} One problem: your details didn't reach our member list, so email ${SITE.email} with your name and we'll add you by hand.`,
    );
    setStep(1);
    setSelMem('');
    setMemError('');
    setErrors({});
    setForm({ ...EMPTY_FORM });
  }

  const isSocial = selMem === 'social';
  const chosenTier = MEMBERSHIP_TIERS.find(tier => tier.id === selMem);
  const cardReady = cardDone.cardNumber && cardDone.cardExpiry && cardDone.cardCvc && form.cardholderName.trim().length > 0;
  const payBlocked = submitting || (!isSocial && !cardReady);

  const helpRow = withReset => (
    <div className="form-help-row">
      <span>Questions? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a></span>
      {withReset && <button type="button" className="link-btn" onClick={startOver}>{confirmReset ? 'Click again to clear the form' : 'Start over'}</button>}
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
                            {GRAD_YEARS_AHEAD.map(y => <option key={y}>{y}</option>)}
                          </optgroup>
                          <optgroup label="Already graduated">
                            {GRAD_YEARS_PAST.map(y => <option key={y}>{y}</option>)}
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
                          <span className="promo-optin-sub">Only for new events. Reply to any of them to stop.</span>
                        </span>
                      </label>
                    </div>
                  </div>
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
                    <div><dt>Membership</dt><dd>{isSocial ? 'Social, free' : 'Full, NZD $10 for the year'} <button type="button" className="link-btn" onClick={() => setStep(1)}>Edit</button></dd></div>
                    <div><dt>Name</dt><dd>{`${form.firstName} ${form.lastName}`.trim()} <button type="button" className="link-btn" onClick={() => setStep(2)}>Edit</button></dd></div>
                    <div><dt>Email</dt><dd>{form.email} <button type="button" className="link-btn" onClick={() => setStep(2)}>Edit</button></dd></div>
                    <div><dt>Studying at</dt><dd>{form.university === ANOTHER_UNI ? form.otherUni.trim() : form.university}{form.year ? `, ${form.year}` : ''} <button type="button" className="link-btn" onClick={() => setStep(2)}>Edit</button></dd></div>
                    {form.atUoA === 'Yes' && <div><dt>Programme</dt><dd>{form.field === NOT_LISTED ? form.otherProgramme.trim() : form.field} <button type="button" className="link-btn" onClick={() => setStep(2)}>Edit</button></dd></div>}
                    {form.atUoA === 'Yes' && <div><dt>Graduating</dt><dd>{form.gradYear} <button type="button" className="link-btn" onClick={() => setStep(2)}>Edit</button></dd></div>}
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
                          <div className="olabel">ALSA Full membership, {SITE.year}</div>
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
                  <div className="form-nav" style={{ marginTop: '28px' }}>
                    <button type="button" className="btn-back" onClick={() => setStep(2)}><ArrowLeftIcon /> Back</button>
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
