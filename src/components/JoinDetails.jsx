// Step 2 of the sign-up form: who you are and where you study. Which questions follow depends on the university.
import { useState } from 'react';
import { FIELDS_OF_STUDY, STUDY_YEARS, UNIVERSITIES } from '../data/site';
import { NOT_LISTED, stageQuestion } from '../data/uoaProgrammes';
import { ANOTHER_UNI, gradYearChoices, stagesOf } from '../utils/joinForm';
import Field from './Field';
import PrivacyNote from './PrivacyNote';
import ProgrammePicker from './ProgrammePicker';

const GRAD_YEARS = gradYearChoices();
const options = list => list.map(item => <option key={item}>{item}</option>);

// Asks once more before it clears a form somebody has filled in.
function StartOver({ onClick }) {
  const [sure, setSure] = useState(false);
  return (
    <button className="pen" type="button" onBlur={() => setSure(false)} onClick={() => (sure ? onClick() : setSure(true))}>
      {sure ? 'Press again to clear the form' : 'Start over'}
    </button>
  );
}

export default function JoinDetails({ form, errors, setField, setUniversity, setProgramme, checkEmail, onStartOver }) {
  const { term, options: stages } = stagesOf(form);
  const answer = (key, more) => ({
    id: `join-${key}`, value: form[key], error: errors[key], onChange: value => setField(key, value), ...more,
  });
  const studentId = <Field label="Student ID" optional half maxLength={20} inputMode="numeric" {...answer('universityId')} />;

  return (
    <>
      <div className="fields">
        <Field label="First name" half autoComplete="given-name" maxLength={60} {...answer('firstName')} />
        <Field label="Last name" half autoComplete="family-name" maxLength={60} {...answer('lastName')} />
        <Field label="Email" type="email" autoComplete="email" maxLength={254} spellCheck={false} onBlur={checkEmail} {...answer('email')} />
        <Field label="Phone" optional type="tel" autoComplete="tel" maxLength={20} {...answer('phone')} />
        <Field label="Where do you study?" as="select" {...answer('university', { onChange: setUniversity })}>
          <option value="">Choose one</option>
          {options(UNIVERSITIES)}
        </Field>

        {form.atUoA === 'Yes' && (
          <>
            <Field
              label="UPI"
              half
              hint="Your university login, like abcd123."
              maxLength={12}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              {...answer('upi')}
            />
            {studentId}
            <Field
              {...answer('field')}
              label="What are you studying?"
              toTop
              hint="Short forms like BCom or LLB work too."
              control={(
                <ProgrammePicker
                  id="join-field"
                  value={form.field}
                  onChange={setProgramme}
                  invalid={Boolean(errors.field)}
                  describedBy="join-field-note"
                />
              )}
            />
            {form.field === NOT_LISTED && <Field label="Name of your programme" maxLength={80} {...answer('otherProgramme')} />}
            <Field label={stageQuestion(term)} half as="select" disabled={!form.field} {...answer('year')}>
              <option value="">{form.field ? 'Choose one' : 'Pick your programme first'}</option>
              {stages.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Field>
            <Field label="Graduation year" half as="select" {...answer('gradYear')}>
              <option value="">Choose one</option>
              <optgroup label="Graduating">{options(GRAD_YEARS.ahead)}</optgroup>
              <optgroup label="Already graduated">{options(GRAD_YEARS.past)}</optgroup>
            </Field>
          </>
        )}

        {form.university === ANOTHER_UNI && (
          <>
            <Field label="Which university?" half autoComplete="organization" maxLength={80} {...answer('otherUni')} />
            {studentId}
          </>
        )}

        {form.atUoA === 'No' && (
          <>
            <Field label="What are you studying?" optional half as="select" {...answer('field')}>
              <option value="">Choose one</option>
              {options(FIELDS_OF_STUDY)}
            </Field>
            <Field label="Year of study" optional half as="select" {...answer('year')}>
              <option value="">Choose one</option>
              {options(STUDY_YEARS)}
            </Field>
          </>
        )}
      </div>

      <label className="check">
        <input type="checkbox" checked={form.promoOptIn} onChange={event => setField('promoOptIn', event.target.checked)} />
        <span>
          Email me when there’s an event on.
          <small>Only for new events. You confirm by email first, and can unsubscribe any time.</small>
        </span>
      </label>
      <PrivacyNote form="join" />
      <StartOver onClick={onStartOver} />
    </>
  );
}
