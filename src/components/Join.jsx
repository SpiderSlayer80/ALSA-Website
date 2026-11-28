// Join — 3-step membership registration form.
//   Step 1: Personal details (name, email, phone, university, year, field)
//   Step 2: Choose Full ($10/yr via Stripe) or Social (free) membership
//   Step 3: Payment (Stripe card element) or free confirmation
// On submit, data is saved to localStorage and the success Modal is triggered via onSuccess().
import { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SITE, MEMBERSHIP_TIERS, UNIVERSITIES, STUDY_YEARS, FIELDS_OF_STUDY } from '../data/site';
import { useToast } from '../context/ToastContext';
import { LockIcon } from './icons';
import lionFace from '../Logos/logo lion face.png';

// Maps step number → how much of the progress bar is filled (animated with scaleX, so layout is untouched).
const PROG = { 1: 0.33, 2: 0.66, 3: 1 };

const stepVariants = {
  enter: { opacity: 0, x: 30 },
  center: { opacity: 1, x: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: -30, transition: { duration: 0.3 } },
};

export default function Join({ onSuccess }) {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [selMem, setSelMem] = useState('full');
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phone: '',
    atUoA: '',           // 'Yes' | 'No'
    upi: '',             // UoA only
    universityId: '',
    university: '',      // non-UoA only
    field: '',
    year: '',
    continuing2027: '',  // 'Yes' | 'No'
    cardholderName: '',  // shown only on step 3
    promoOptIn: false,   // opt-in to event announcement emails
  });
  const [cardError, setCardError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const stripeRef = useRef(null);
  // Three Stripe elements — once you mount cardNumber, expiry/cvc are linked
  // automatically and confirmCardPayment only needs the cardNumber reference.
  const cardElRefs = useRef({ number: null, expiry: null, cvc: null });
  const mountedRefs = useRef({ number: false, expiry: false, cvc: false });
  const divRefs = useRef({ number: null, expiry: null, cvc: null });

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
          fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Outfit:wght@400' }],
        });
        const style = {
          base: {
            fontFamily: 'Outfit,sans-serif',
            fontSize: '15px',
            color: '#0a1628',
            '::placeholder': { color: '#9aaabb' },
          },
        };
        cardElRefs.current.number = elements.create('cardNumber', { style, showIcon: true });
        cardElRefs.current.expiry = elements.create('cardExpiry', { style });
        cardElRefs.current.cvc    = elements.create('cardCvc',    { style });
        // Surface validation errors from any of the three fields, and clear
        // them when the field becomes valid — otherwise an "incomplete" error
        // shown mid-typing persists even after the full number is entered.
        const onChange = e => setCardError(e.error ? e.error.message : '');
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

  function setField(key, value) {
    setForm(f => ({ ...f, [key]: value }));
  }

  function goToStep(n) {
    if (n > 1) {
      const isUoA = form.atUoA === 'Yes';
      const missing =
        !form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.atUoA ||
        (isUoA && !form.upi.trim()) ||
        (!isUoA && !form.university);
      if (missing) {
        toast.error('Please fill in all required fields (*) before continuing.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
        toast.error('That email address doesn\'t look right — please double-check it.');
        return;
      }
    }
    setStep(n);
  }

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
      fieldUoA:       isUoA ? form.field         : '',
      yearUoA:        isUoA ? form.year          : '',
      continuing2027: isUoA ? form.continuing2027 : '',
      paidUoA:        isUoA ? paid               : '',
      // Non-UoA columns (cols 12-16)
      universityOther: !isUoA ? form.university  : '',
      universityIdOther: !isUoA ? form.universityId : '',
      fieldOther:     !isUoA ? form.field        : '',
      yearOther:      !isUoA ? form.year         : '',
      paidOther:      !isUoA ? paid              : '',
      // Extra
      phone:          form.phone,
      membership:     selMem === 'full' ? 'Full Member' : 'Social Member',
      promoOptIn:     form.promoOptIn ? 'Yes' : 'No',
    };

    if (selMem === 'full' && stripeRef.current && cardElRefs.current.number) {
      if (!form.cardholderName.trim()) {
        setCardError('Please enter the cardholder name.');
        setSubmitting(false);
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
          setCardError(intentBody?.error || 'We couldn\'t start the payment. Please try again in a moment.');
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
    if (SITE.sheetsUrl) {
      try {
        await fetch(SITE.sheetsUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      } catch (_) {}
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

    setSubmitting(false);
    const payNote = selMem === 'full'
      ? `Your NZD $10 payment went through securely via Stripe${data.stripePaymentIntentId ? ` (ref ${data.stripePaymentIntentId})` : ''}. A receipt is on its way to your inbox.`
      : 'Social Membership is free — you\'re all set. Welcome aboard!';
    onSuccess(data.email, payNote);
    setStep(1);
    setSelMem('full');
    setForm({ firstName: '', lastName: '', email: '', phone: '', atUoA: '', upi: '', universityId: '', university: '', field: '', year: '', continuing2027: '', cardholderName: '', promoOptIn: false });
  }

  const isSocial = selMem === 'social';

  return (
    <section id="join">
      <div className="join-bg1" />
      <div className="join-bg2" />
      <div className="join-deco" />

      <div className="join-wrap">
        <motion.div
          className="join-head"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="sec-eyebrow" style={{ color: 'rgba(245,184,0,.7)', justifyContent: 'center' }}>
            Become a Member
          </div>
          <h2 className="sec-h">Join the ALSA Family</h2>
          <p>Three quick steps and you're in — every event, every member discount, and a few hundred new mates across Auckland.</p>
        </motion.div>

        <motion.div
          className="form-shell"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="form-progress">
            <motion.div
              className="form-prog-bar"
              style={{ width: '100%', transformOrigin: 'left center' }}
              initial={false}
              animate={{ scaleX: PROG[step] }}
              transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
            />
          </div>

          <div className="form-body">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div key="s1" variants={stepVariants} initial="enter" animate="center" exit="exit">
                  <div className="step-label">Step 1 of 3</div>
                  <div className="step-title">First, a bit about you</div>
                  <div className="fgrid">
                    <div className="fg">
                      <label htmlFor="join-firstName">First Name *</label>
                      <input id="join-firstName" autoComplete="given-name" maxLength={60} type="text" placeholder="e.g. Amara" value={form.firstName} onChange={e => setField('firstName', e.target.value)} />
                    </div>
                    <div className="fg">
                      <label htmlFor="join-lastName">Last Name *</label>
                      <input id="join-lastName" autoComplete="family-name" maxLength={60} type="text" placeholder="e.g. Silva" value={form.lastName} onChange={e => setField('lastName', e.target.value)} />
                    </div>
                    <div className="fg">
                      <label htmlFor="join-email">Email Address *</label>
                      <input id="join-email" autoComplete="email" maxLength={254} type="email" placeholder="you@example.com" value={form.email} onChange={e => setField('email', e.target.value)} />
                    </div>
                    <div className="fg">
                      <label htmlFor="join-phone">Phone Number</label>
                      <input id="join-phone" autoComplete="tel" maxLength={20} type="tel" placeholder="+64 21 000 0000" value={form.phone} onChange={e => setField('phone', e.target.value)} />
                    </div>
                    <div className="fg full">
                      <label htmlFor="join-atUoA">Are you currently studying at the University of Auckland? *</label>
                      <select id="join-atUoA" value={form.atUoA} onChange={e => setField('atUoA', e.target.value)}>
                        <option value="">Select an option</option>
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                      </select>
                    </div>

                    {form.atUoA === 'Yes' && <>
                      <div className="fg">
                        <label htmlFor="join-upi">UPI *<span className="fg-hint"> e.g. lbal981</span></label>
                        <input id="join-upi" maxLength={12} type="text" placeholder="e.g. lbal981" value={form.upi} onChange={e => setField('upi', e.target.value)} />
                      </div>
                      <div className="fg">
                        <label htmlFor="join-universityId">Student ID</label>
                        <input id="join-universityId" maxLength={20} type="text" placeholder="e.g. 123456789" value={form.universityId} onChange={e => setField('universityId', e.target.value)} />
                      </div>
                    </>}

                    {form.atUoA === 'No' && <>
                      <div className="fg">
                        <label htmlFor="join-university">Your University *</label>
                        <select id="join-university" value={form.university} onChange={e => setField('university', e.target.value)}>
                          <option value="">Select your university</option>
                          {UNIVERSITIES.filter(u => !u.includes('UoA')).map(u => <option key={u}>{u}</option>)}
                        </select>
                      </div>
                      <div className="fg">
                        <label htmlFor="join-universityId-2">Student ID</label>
                        <input id="join-universityId-2" maxLength={20} type="text" placeholder="Student ID number" value={form.universityId} onChange={e => setField('universityId', e.target.value)} />
                      </div>
                    </>}

                    {form.atUoA && <>
                      <div className="fg">
                        <label htmlFor="join-field">What are you studying?</label>
                        <select id="join-field" value={form.field} onChange={e => setField('field', e.target.value)}>
                          <option value="">Select field</option>
                          {FIELDS_OF_STUDY.map(f => <option key={f}>{f}</option>)}
                        </select>
                      </div>
                      <div className="fg">
                        <label htmlFor="join-year">Year of Study in 2026</label>
                        <select id="join-year" value={form.year} onChange={e => setField('year', e.target.value)}>
                          <option value="">Select year</option>
                          {STUDY_YEARS.map(y => <option key={y}>{y}</option>)}
                        </select>
                      </div>
                      {form.atUoA === 'Yes' && (
                        <div className="fg full">
                          <label htmlFor="join-continuing2027">Will you still be a student in 2027?</label>
                          <select id="join-continuing2027" value={form.continuing2027} onChange={e => setField('continuing2027', e.target.value)}>
                            <option value="">Select an option</option>
                            <option value="Yes">Yes</option>
                            <option value="No">No</option>
                          </select>
                        </div>
                      )}
                    </>}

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
                          <span className="promo-optin-title">Email me about upcoming ALSA events</span>
                          <span className="promo-optin-sub">Optional. We'll only email when something new is on — unsubscribe anytime by replying.</span>
                        </span>
                      </label>
                    </div>
                  </div>
                  <div className="form-nav">
                    <div className="step-dots">
                      <div className="sdot active" /><div className="sdot" /><div className="sdot" />
                    </div>
                    <motion.button className="btn-next" onClick={() => goToStep(2)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                      Choose Membership →
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div key="s2" variants={stepVariants} initial="enter" animate="center" exit="exit">
                  <div className="step-label">Step 2 of 3</div>
                  <div className="step-title">Choose Your Membership</div>
                  <div className="mem-grid">
                    {MEMBERSHIP_TIERS.map(tier => (
                      <motion.label
                        key={tier.id}
                        className={`mem-card ${selMem === tier.id ? 'chosen' : ''}`}
                        onClick={() => setSelMem(tier.id)}
                        whileHover={{ y: -4 }}
                      >
                        <input type="radio" name="mem" value={tier.id} readOnly checked={selMem === tier.id} />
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
                  <div className="form-nav" style={{ marginTop: '28px' }}>
                    <button className="btn-back" onClick={() => setStep(1)}>← Back</button>
                    <div className="step-dots">
                      <div className="sdot done" /><div className="sdot active" /><div className="sdot" />
                    </div>
                    <motion.button className="btn-next" onClick={() => setStep(3)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                      Continue →
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div key="s3" variants={stepVariants} initial="enter" animate="center" exit="exit">
                  <div className="step-label">Step 3 of 3</div>
                  <div className="step-title">{isSocial ? 'Confirm Registration' : 'Secure Payment'}</div>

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
                        Social Membership is completely free! Click confirm to join the ALSA community.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="order-box">
                        <div>
                          <div className="olabel">ALSA Full Membership 2026</div>
                          <div className="osub">All events, discounts &amp; voting rights</div>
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
                          <label htmlFor="join-cardholderName">Cardholder Name *</label>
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
                        <div className="fg full">
                          <label>Card Number *</label>
                          <div ref={setNumberRef} className="stripe-field" />
                        </div>
                        <div className="fg">
                          <label>Expiry *</label>
                          <div ref={setExpiryRef} className="stripe-field" />
                        </div>
                        <div className="fg">
                          <label>CVC *</label>
                          <div ref={setCvcRef} className="stripe-field" />
                        </div>
                      </div>
                      {cardError && <div id="card-errors">{cardError}</div>}
                    </>
                  )}

                  <div className="form-nav" style={{ marginTop: '28px' }}>
                    <button className="btn-back" onClick={() => setStep(2)}>← Back</button>
                    <div className="step-dots">
                      <div className="sdot done" /><div className="sdot done" /><div className="sdot active" />
                    </div>
                    <motion.button
                      className={`btn-next ${!isSocial ? 'btn-pay' : ''}`}
                      onClick={handleSubmit}
                      disabled={submitting}
                      whileHover={{ scale: submitting ? 1 : 1.04 }}
                      whileTap={{ scale: submitting ? 1 : 0.97 }}
                    >
                      {submitting ? 'Processing…' : isSocial ? 'Confirm & Join Free →' : 'Pay NZD $10 →'}
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
