// Step 2 of Join: who you are and what you study, with an inline error under each field that needs fixing.
// University of Auckland students get the UPI, programme and stage questions; everyone else a few optional ones.
import { motion } from 'framer-motion';
import { UNIVERSITIES, STUDY_YEARS, FIELDS_OF_STUDY } from '../../data/site';
import { NOT_LISTED, stageQuestion } from '../../data/uoaProgrammes';
import { ANOTHER_UNI, gradYearChoices, stagesOf } from '../../utils/joinForm';
import { ArrowRightIcon, ArrowLeftIcon } from '../icons';
import PrivacyNote from '../PrivacyNote';
import ProgrammePicker from '../ProgrammePicker';
import StepForm from './StepForm';

const GRAD_YEARS = gradYearChoices();

export default function DetailsStep({
  form, errors, setField, onUniversity, onProgramme, onEmailBlur, isSocial, trap, setTrap, helpRow, onBack, onSubmit, onShown,
}) {
  const errProps = key => (errors[key] ? { 'aria-invalid': true, 'aria-describedby': `err-${key}` } : {});
  const fieldError = key => (errors[key] ? <div className="fg-err" id={`err-${key}`} role="alert">{errors[key]}</div> : null);

  return (
    <StepForm step={2} title="Your details" onSubmit={onSubmit} onShown={onShown}>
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
          <input id="join-email" autoComplete="email" maxLength={254} type="email" placeholder="you@example.com" value={form.email} onChange={e => setField('email', e.target.value)} onBlur={onEmailBlur} {...errProps('email')} />
          {fieldError('email')}
        </div>
        <div className="fg">
          <label htmlFor="join-phone">Phone number</label>
          <input id="join-phone" autoComplete="tel" maxLength={20} type="tel" placeholder="+64 21 000 0000" value={form.phone} onChange={e => setField('phone', e.target.value)} />
        </div>
        <div className="fg full">
          <label htmlFor="join-university">Where do you study? *</label>
          <select id="join-university" value={form.university} onChange={e => onUniversity(e.target.value)} {...errProps('university')}>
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
              onChange={onProgramme}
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
        <button type="button" className="btn-back" onClick={onBack}><ArrowLeftIcon /> Back</button>
        <motion.button className="btn-next" type="submit" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
          {isSocial ? 'Review and confirm' : 'Continue to payment'} <ArrowRightIcon />
        </motion.button>
      </div>
      {helpRow}
    </StepForm>
  );
}
