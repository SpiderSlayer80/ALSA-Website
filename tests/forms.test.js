// The Join form's rules, the email check and the date helpers: pure functions, no browser needed.
import { describe, it, expect } from 'vitest';
import { isValidEmail } from '../src/utils/validation.js';
import { splitShortDate, todayISO, membershipEnds } from '../src/utils/dates.js';
import { upcomingEvents } from '../src/utils/events.js';
import { pastCommittees } from '../src/utils/pastCommittees.js';
import {
  EMPTY_FORM, UOA, ANOTHER_UNI, validateDetails, applyUniversity, applyProgramme, buildSignupPayload,
  gradYearChoices, loadDraft, saveDraft, clearDraft, friendlyCardError, successNote, DRAFT_KEY,
} from '../src/utils/joinForm.js';
import { NOT_LISTED } from '../src/data/uoaProgrammes.js';

// a minimal sessionStorage stand-in
const memoryStorage = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};

const uoaForm = (over = {}) => ({
  ...EMPTY_FORM, firstName: 'Test', lastName: 'User', email: 'test@example.com', university: UOA, atUoA: 'Yes',
  upi: 'abcd123', field: 'Bachelor of Commerce', year: 'Year 2', gradYear: '2028', ...over,
});

describe('isValidEmail', () => {
  it.each(['a@b.co', ' test@example.com ', 'first.last+tag@uni.ac.nz'])('accepts %s', e => expect(isValidEmail(e)).toBe(true));
  it.each(['', 'nope', 'a@b', 'a@b.c', 'a b@c.co', 'a@b.co,c@d.co', 'a@b.co;c@d.co', null, undefined, 42])('rejects %s', e => expect(isValidEmail(e)).toBe(false));
});

describe('dates', () => {
  it('splits "19 MAR" and tolerates junk', () => {
    expect(splitShortDate('19 MAR')).toEqual({ day: '19', month: 'MAR' });
    expect(splitShortDate('')).toEqual({ day: '', month: '' });
    expect(splitShortDate(undefined)).toEqual({ day: '', month: '' });
  });
  it('todayISO is the local calendar day, not the UTC one', () => {
    const real = Date;
    // 11:30pm local on 19 March: in UTC+12/13 the UTC date would already be the 20th (or still the 19th elsewhere)
    globalThis.Date = class extends real { constructor(...a) { super(...(a.length ? a : [2026, 2, 19, 23, 30])); } };
    try { expect(todayISO()).toBe('2026-03-19'); } finally { globalThis.Date = real; }
  });
});

describe('validateDetails', () => {
  it('asks for the basics on an empty form', () => {
    expect(Object.keys(validateDetails(EMPTY_FORM)).sort()).toEqual(['email', 'firstName', 'lastName', 'university']);
  });
  it('accepts a complete UoA form', () => expect(validateDetails(uoaForm())).toEqual({}));
  it('requires UPI, programme, stage and graduation year for UoA students', () => {
    const e = validateDetails(uoaForm({ upi: '', field: '', year: '', gradYear: '' }));
    expect(Object.keys(e).sort()).toEqual(['field', 'gradYear', 'upi', 'year']);
  });
  it('checks the UPI shape', () => expect(validateDetails(uoaForm({ upi: '12345' })).upi).toMatch(/few letters then numbers/));
  it('wants the programme name when it is not listed', () => {
    expect(validateDetails(uoaForm({ field: NOT_LISTED })).otherProgramme).toBeTruthy();
    expect(validateDetails(uoaForm({ field: NOT_LISTED, otherProgramme: 'Something new' }))).toEqual({});
  });
  it('rejects a stage that does not belong to the programme (Part II is not a Commerce year)', () => {
    expect(validateDetails(uoaForm({ year: 'Part II' })).year).toBeTruthy();
    expect(validateDetails(uoaForm({ field: 'Bachelor of Engineering (Honours)', year: 'Part II' }))).toEqual({});
  });
  it('rejects a list of emails', () => expect(validateDetails(uoaForm({ email: 'a@b.co,c@d.co' })).email).toBeTruthy());
  it('asks which university for "Another university" and nothing else', () => {
    const base = { ...EMPTY_FORM, firstName: 'T', lastName: 'U', email: 'a@b.co', university: ANOTHER_UNI, atUoA: 'No' };
    expect(validateDetails(base).otherUni).toBeTruthy();
    expect(validateDetails({ ...base, otherUni: 'Somewhere' })).toEqual({});
  });
});

describe('choices knock on to other answers', () => {
  it('switching between UoA and another university clears the study answers', () => {
    const next = applyUniversity(uoaForm(), ANOTHER_UNI);
    expect(next).toMatchObject({ atUoA: 'No', university: ANOTHER_UNI, field: '', year: '', gradYear: '', otherProgramme: '' });
  });
  it('choosing the same side keeps the study answers', () => {
    expect(applyUniversity(uoaForm(), UOA).field).toBe('Bachelor of Commerce');
  });
  it('a new programme keeps the year only if it still fits', () => {
    expect(applyProgramme(uoaForm({ year: 'Year 2' }), 'Bachelor of Arts').year).toBe('Year 2');
    expect(applyProgramme(uoaForm({ year: 'Year 2' }), 'Bachelor of Engineering (Honours)').year).toBe('');
  });
});

describe('buildSignupPayload', () => {
  it('fills the UoA columns for a UoA Full member', () => {
    const p = buildSignupPayload(uoaForm({ phone: '021 000 0000', promoOptIn: true }), 'full', 2026);
    expect(p).toMatchObject({
      firstName: 'Test', email: 'test@example.com', atUoA: 'Yes', upi: 'abcd123', fieldUoA: 'Bachelor of Commerce', yearUoA: 'Year 2',
      gradYear: '2028', continuingNextYear: 'Yes', paidUoA: 'Yes (via website)', membership: 'Full Member', promoOptIn: 'Yes', phone: '021 000 0000',
      universityOther: '', fieldOther: '', paidOther: '',
    });
    expect(p).not.toHaveProperty('timestamp'); // the Apps Script sets the time
  });
  it('says "No" to next year once the graduation year has come', () => {
    expect(buildSignupPayload(uoaForm({ gradYear: '2026' }), 'social', 2026).continuingNextYear).toBe('No');
  });
  it('uses the typed programme when it is not listed', () => {
    expect(buildSignupPayload(uoaForm({ field: NOT_LISTED, otherProgramme: ' Made Up ' }), 'social').fieldUoA).toBe('Made Up');
  });
  it('fills the "Other" columns for students elsewhere', () => {
    const p = buildSignupPayload({ ...EMPTY_FORM, firstName: 'A', lastName: 'B', email: 'a@b.co', university: ANOTHER_UNI, atUoA: 'No', otherUni: 'Elsewhere', field: 'Law', year: '1st Year' }, 'social');
    expect(p).toMatchObject({ universityOther: 'Elsewhere', fieldOther: 'Law', yearOther: '1st Year', paidOther: 'Social (Free)', upi: '', fieldUoA: '', gradYear: '', membership: 'Social Member', promoOptIn: 'No' });
  });
});

describe('graduation years', () => {
  it('lists this year and eight more, then six past years', () => {
    const { ahead, past } = gradYearChoices(2026);
    expect(ahead[0]).toBe('2026'); expect(ahead).toHaveLength(9); expect(ahead.at(-1)).toBe('2034');
    expect(past).toEqual(['2025', '2024', '2023', '2022', '2021', '2020']);
  });
});

describe('draft in sessionStorage', () => {
  it('saves only non-sensitive answers and restores them', () => {
    const s = memoryStorage();
    saveDraft(3, 'full', uoaForm({ phone: '021 555', universityId: '123456789' }), s);
    const raw = s.getItem(DRAFT_KEY);
    expect(raw).not.toContain('021 555'); expect(raw).not.toContain('123456789'); expect(raw).not.toContain('abcd123'); // phone, ID, UPI
    const d = loadDraft(s);
    expect(d.step).toBe(2); // never restores to the payment step
    expect(d.selMem).toBe('full');
    expect(d.fields.email).toBe('test@example.com');
  });
  it('drops a saved university that is no longer an option', () => {
    const s = memoryStorage();
    s.setItem(DRAFT_KEY, JSON.stringify({ step: 2, selMem: 'social', fields: { university: 'Massey University (Albany)', atUoA: 'No', email: 'a@b.co' } }));
    const d = loadDraft(s);
    expect(d.fields.university).toBeUndefined(); expect(d.fields.atUoA).toBeUndefined(); expect(d.fields.email).toBe('a@b.co');
  });
  it('survives corrupt data and can be cleared', () => {
    const s = memoryStorage(); s.setItem(DRAFT_KEY, '{not json');
    expect(loadDraft(s)).toEqual({});
    saveDraft(1, '', EMPTY_FORM, s); clearDraft(s);
    expect(s.getItem(DRAFT_KEY)).toBeNull();
  });
});

describe('messages', () => {
  it('replaces our technical card errors but keeps Stripe\'s own words', () => {
    expect(friendlyCardError('Stripe init failed: x', 'a@b.co')).toMatch(/couldn't load.*a@b\.co/);
    expect(friendlyCardError('Your card number is incomplete.', 'a@b.co')).toBe('Your card number is incomplete.');
  });
  it('writes the success note, flagging a save problem', () => {
    expect(successNote('social', undefined, true, 'a@b.co')).toBe('Social membership is free, so there is nothing to pay.');
    expect(successNote('full', 'pi_123', true, 'a@b.co')).toContain('Stripe ref pi_123');
    expect(successNote('full', 'pi_123', true, 'a@b.co')).toContain(`until ${membershipEnds()}`);
    expect(successNote('full', 'pi_123', false, 'a@b.co')).toContain('email a@b.co');
  });
});

describe('membership end date', () => {
  it('is 31 December of the New Zealand year, whatever month it is bought in', () => {
    expect(membershipEnds(new Date('2026-03-01T00:00:00Z'))).toBe('31 December 2026');
    expect(membershipEnds(new Date('2026-12-31T10:59:00Z'))).toBe('31 December 2026');   // 11:59pm in Auckland
    expect(membershipEnds(new Date('2026-12-31T11:01:00Z'))).toBe('31 December 2027');   // just after midnight there
  });
});

describe('upcoming events', () => {
  it('are soonest first, include today, and skip past, hidden and undated ones', () => {
    const list = [
      { id: 'later', dateISO: '2026-09-01' }, { id: 'today', dateISO: '2026-06-05' }, { id: 'past', dateISO: '2026-06-04' },
      { id: 'hidden', dateISO: '2026-07-01', hidden: true }, { id: 'undated' },
    ];
    expect(upcomingEvents(list, '2026-06-05').map(e => e.id)).toEqual(['today', 'later']);
  });
});

describe('Hall of Fame file names', () => {
  it('become people or teams, newest year first, leaders first', () => {
    const years = pastCommittees({
      '../past execs/2020/Sam - Treasurer (2020).jpg': 's', '../past execs/2020/Alex - president (2020).jpg': 'a',
      '../past execs/2023/Finance 2023.jpg': 'f', '../past execs/2023/Leadership 2023.jpg': 'l',
    });
    expect(years.map(y => [y.year, y.isFounding])).toEqual([[2023, false], [2020, true]]);
    expect(years[0].teams.map(t => t.team)).toEqual(['Leadership', 'Finance']);
    expect(years[1].members.map(m => [m.name, m.role, m.url])).toEqual([['Alex', 'president', 'a'], ['Sam', 'Treasurer', 's']]);
  });
});
