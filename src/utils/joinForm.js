// The Join form's rules, with no React in them so they can be tested on their own: what a blank form looks
// like, which answers are required, how choices knock on to other answers, the draft kept in sessionStorage,
// the exact payload sent to the Apps Script (its keys are the Members sheet's columns; see apps-script.gs), and
// the order things happen in when somebody presses the last button.
import { FULL_PRICE, SITE, UNIVERSITIES } from '../data/site';
import { stagesFor, NOT_LISTED, isProgrammeChoice } from '../data/uoaProgrammes';
import { BAD_EMAIL, isValidEmail } from './validation';
import { membershipEnds } from './dates';
import { postToScript, keepPending, clearPending } from './submit';
import { takePayment, forgetPayment } from './payment';

// UNIVERSITIES[0] is the University of Auckland (shows the UPI and programme questions); [1] asks which
// university in a text box. The list is in src/data/site.js.
export const UOA = UNIVERSITIES[0];
export const ANOTHER_UNI = UNIVERSITIES[1];

export const EMPTY_FORM = {
  firstName: '', lastName: '', email: '', phone: '',
  atUoA: '',            // 'Yes' | 'No', derived from the university choice
  upi: '',              // UoA only
  universityId: '',
  university: '',      // one of UNIVERSITIES
  otherUni: '',        // typed name when ANOTHER_UNI is chosen
  field: '',           // UoA: a programme from the picker (or NOT_LISTED); others: a broad field
  otherProgramme: '',  // typed when the programme isn't listed
  year: '',            // UoA: a stage from stagesFor(); others: a study year
  gradYear: '',        // UoA only, required
  cardholderName: '',  // shown only on step 3
  promoOptIn: false,   // opt-in to event announcement emails
};

// Where somebody studies and what, in words: their own when they typed one instead of picking it from a list.
export const universityOf = form => (form.university === ANOTHER_UNI ? form.otherUni.trim() : form.university);
export const programmeOf = form => (form.field === NOT_LISTED ? form.otherProgramme.trim() : form.field);

// Graduation year choices: this year and the next eight first, then the last six years for alumni.
export function gradYearChoices(thisYear = new Date().getFullYear()) {
  return {
    ahead: Array.from({ length: 9 }, (_, i) => String(thisYear + i)),
    past: Array.from({ length: 6 }, (_, i) => String(thisYear - 1 - i)),
  };
}

// Where a UoA student is in their programme, in its own words (Part II, Stage I, Year 3...).
export const stagesOf = form => stagesFor(form.field === NOT_LISTED ? '' : form.field);

// What is wrong with step 2 (details): { key: message }, empty when everything is fine. The control of a key is "join-<key>".
export function validateDetails(form) {
  const e = {};
  if (!form.firstName.trim()) e.firstName = 'Enter your first name.';
  if (!form.lastName.trim()) e.lastName = 'Enter your last name.';
  if (!form.email.trim()) e.email = 'Enter your email address.';
  else if (!isValidEmail(form.email)) e.email = BAD_EMAIL;
  if (!form.university) e.university = 'Choose where you study.';
  else if (form.university === ANOTHER_UNI && !form.otherUni.trim()) e.otherUni = 'Tell us which university.';
  if (form.atUoA === 'Yes') {
    if (!form.upi.trim()) e.upi = 'Enter your UPI, for example abcd123.';
    else if (!/^[a-z]+\d+$/i.test(form.upi.trim())) e.upi = 'A UPI is a few letters then numbers, like abcd123. Check it for typos.';
    if (!form.field || !isProgrammeChoice(form.field)) e.field = 'Choose your programme from the list. Not there? Pick “My programme isn’t listed”.';
    else if (form.field === NOT_LISTED && !form.otherProgramme.trim()) e.otherProgramme = 'Type the name of your programme.';
    const st = stagesOf(form);
    if (!form.year || !st.options.some(o => o.value === form.year)) {
      e.year = st.term === 'Part' ? 'Choose which Part you are in.' : st.term === 'Stage' ? 'Choose which Stage you are in.' : 'Choose which year you are in.';
    }
    if (!form.gradYear) e.gradYear = 'Choose the year you expect to graduate.';
  }
  return e;
}

// Choosing a university also sets atUoA. UoA students and others answer different study questions, so
// switching between the two clears those answers.
export function applyUniversity(form, value) {
  const atUoA = value ? (value === UOA ? 'Yes' : 'No') : '';
  const study = atUoA !== form.atUoA ? { field: '', otherProgramme: '', year: '', gradYear: '' } : {};
  return { ...form, ...study, university: value, atUoA };
}

// A new programme can use different stages (Parts, Stages or years): keep the year only if it still fits.
export function applyProgramme(form, value) {
  const next = { ...form, field: value };
  if (form.year && !stagesOf(next).options.some(o => o.value === form.year)) next.year = '';
  return next;
}

// The body POSTed to the Apps Script. Keys map onto the Members sheet columns; the script ignores keys it does
// not know and sets the timestamp itself. UoA answers fill the "UoA" columns, everyone else the "Other" ones.
export function buildSignupPayload(form, membership, thisYear = new Date().getFullYear()) {
  const isUoA = form.atUoA === 'Yes';
  const paid = membership === 'full' ? 'Yes (via website)' : 'Social (Free)';
  return {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    email: form.email.trim(),
    atUoA: form.atUoA,
    // UoA columns
    upi: isUoA ? form.upi : '',
    universityId: isUoA ? form.universityId : '',
    fieldUoA: isUoA ? programmeOf(form) : '',
    yearUoA: isUoA ? form.year : '',
    continuingNextYear: isUoA && form.gradYear ? (Number(form.gradYear) > thisYear ? 'Yes' : 'No') : '', // still a student next year
    gradYear: isUoA ? form.gradYear : '',
    paidUoA: isUoA ? paid : '',
    // other universities' columns
    universityOther: !isUoA ? universityOf(form) : '',
    universityIdOther: !isUoA ? form.universityId : '',
    fieldOther: !isUoA ? form.field : '',
    yearOther: !isUoA ? form.year : '',
    paidOther: !isUoA ? paid : '',
    // everyone
    phone: form.phone,
    membership: membership === 'full' ? 'Full Member' : 'Social Member',
    promoOptIn: form.promoOptIn ? 'Yes' : 'No',
  };
}

// ── Sending the sign-up ──
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// The script ignores a submissionId it has already saved. So an identical retry keeps its id, and changed answers
// get a new one. `last` is what this returned the time before; pass null to start afresh.
export function submissionFor(payload, last) {
  const answers = JSON.stringify(payload);
  return last?.answers === answers ? last : { answers, id: newId() };
}

// Takes the payment (Full members only) and sends the sign-up. A copy stays on this device from just before the
// card is charged until the script has it, so a closed tab or a lost connection does not lose a paid member.
// `payment` is { stripe, card, name, supportEmail }, or null for Social.
// Resolves to { paymentError } when the person should stay on the payment step, or to
// { status: 'saved' | 'refused' | 'unknown', error, paymentIntentId }.
export async function completeSignup(data, { url, payment = null, storage, fetchImpl, wait }) {
  let signup = data;

  if (payment) {
    // Tell the script which email Stripe has, if the person corrected it after the payment was started.
    const withPayment = (id, paidEmail) => ({
      ...data,
      stripePaymentIntentId: id,
      ...(paidEmail.trim().toLowerCase() !== data.email.trim().toLowerCase() ? { paidEmail } : {}),
    });
    const paid = await takePayment({
      ...payment,
      email: data.email,
      memberName: `${data.firstName} ${data.lastName}`,
      onStart: (id, paidEmail) => keepPending({ ...withPayment(id, paidEmail), unconfirmed: true }, storage),
      fetchImpl,
      storage,
    });
    if (paid.error) {
      if (!paid.unsure) clearPending(data.submissionId, storage);
      return { paymentError: paid.error };
    }
    signup = { ...withPayment(paid.paymentIntentId, paid.paidEmail), paymentStatus: 'Paid' };
  }

  keepPending(signup, storage);
  const result = await postToScript(url, signup, { retryNetwork: true, fetchImpl, wait });
  // A paid sign-up that did not get through is sent again on the next visit. A Social one is not: the person is
  // told straight away and can press the button again.
  if (result.status === 'saved' || !payment) clearPending(signup.submissionId, storage);
  if (result.status === 'saved' && payment) forgetPayment(signup.stripePaymentIntentId, storage);
  return { ...result, paymentIntentId: signup.stripePaymentIntentId };
}

// ── Draft: non-sensitive answers kept in sessionStorage so a refresh mid-form loses nothing ──
// Phone, student ID, UPI and card details are never stored.
export const DRAFT_KEY = 'alsaJoinDraft';
const DRAFT_FIELDS = ['firstName', 'lastName', 'email', 'atUoA', 'university', 'otherUni', 'field', 'otherProgramme', 'year', 'gradYear', 'promoOptIn'];

// Reading window.sessionStorage throws in a browser that blocks storage, so it happens inside the try.
export function loadDraft(storage) {
  try {
    const raw = JSON.parse((storage ?? window.sessionStorage).getItem(DRAFT_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return {};
    // a draft saved before the university options changed: drop the stale choice
    if (raw.fields && raw.fields.university && !UNIVERSITIES.includes(raw.fields.university)) {
      delete raw.fields.university;
      delete raw.fields.atUoA;
    }
    return raw;
  } catch {
    return {};
  }
}

export function saveDraft(step, membership, form, storage) {
  try {
    const fields = {};
    DRAFT_FIELDS.forEach(k => { fields[k] = form[k]; });
    (storage ?? window.sessionStorage).setItem(DRAFT_KEY, JSON.stringify({ step: Math.min(step, 2), selMem: membership, fields }));
  } catch { /* storage full or blocked: the draft is a convenience only */ }
}

export function clearDraft(storage) {
  try { (storage ?? window.sessionStorage).removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

// ── Messages ──
// Said when Stripe's part of the form cannot start, whatever the reason. Mistakes in the card fields come in Stripe's
// own words, which are plain enough.
export const NO_CARD_FORM = `The secure card form couldn’t load. Refresh the page and try again, or email ${SITE.email} and we’ll sort it out.`;

// The success message shown after joining. `saved` is false when the details did not reach the member list. Only then
// does somebody need the payment's reference: otherwise it is in the receipt.
export function successNote(membership, paymentId, saved, supportEmail) {
  const note = membership === 'full'
    ? `Your ${FULL_PRICE} payment went through. The receipt is on its way to your inbox. Your membership runs until ${membershipEnds()}.`
    : 'Social membership is free, so there is nothing to pay.';
  const proof = paymentId ? ` and this payment reference: ${paymentId}` : '';
  return saved ? note : `${note} One problem: your details didn’t reach our member list. Email ${supportEmail} with your name${proof}, and we’ll add you by hand.`;
}
