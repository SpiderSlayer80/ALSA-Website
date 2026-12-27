// The form inside the "Ask us something" sheet. The committee gets it by email (see apps-script.gs).
import { useState } from 'react';
import { SITE } from '../data/site';
import { postToScript } from '../utils/submit';
import { BAD_EMAIL, isValidEmail } from '../utils/validation';
import Field from './Field';
import PrivacyNote from './PrivacyNote';
import Trap from './Trap';

const EMPTY = { name: '', email: '', message: '' };

function mistakes({ name, email, message }) {
  const wrong = {};
  if (!name.trim()) wrong.name = 'Enter your name.';
  if (!email.trim()) wrong.email = 'Enter your email so we can reply.';
  else if (!isValidEmail(email)) wrong.email = BAD_EMAIL;
  if (!message.trim()) wrong.message = 'Write a short message.';
  return wrong;
}

// The form, and the button just pressed, are gone once a message is sent, so the keyboard moves to the thank-you.
const focusOnMount = node => node?.focus();

export default function AskForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(''); // what went wrong with the last try
  const [sent, setSent] = useState(null); // who it was from, once it is sent
  const [trap, setTrap] = useState(''); // see Trap.jsx

  const answer = key => ({
    id: `ask-${key}`,
    value: form[key],
    error: errors[key],
    readOnly: sending,
    onChange: value => {
      setForm(now => ({ ...now, [key]: value }));
      setErrors(now => ({ ...now, [key]: undefined }));
    },
  });

  async function send() {
    const wrong = mistakes(form);
    setErrors(wrong);
    const [first] = Object.keys(wrong);
    if (first) {
      document.getElementById(`ask-${first}`).focus();
      return;
    }
    setSending(true);
    setFailed('');
    const result = await postToScript(SITE.sheetsUrl, {
      formType: 'contact',
      name: form.name,
      email: form.email,
      message: form.message,
      website: trap,
    });
    setSending(false);
    if (result.status !== 'saved') {
      setFailed(result.error || 'Check your connection and try again.');
      return;
    }
    setSent({ name: form.name.trim(), email: form.email.trim() });
    setForm(EMPTY);
  }

  if (sent) {
    return (
      <div className="sent" role="status" tabIndex={-1} ref={focusOnMount}>
        <h3>Message sent</h3>
        <p>Thanks, {sent.name}. We’ll reply to {sent.email}.</p>
        <button className="next" type="button" onClick={() => setSent(null)}>Send another message</button>
      </div>
    );
  }

  return (
    <form className="ask-form" noValidate onSubmit={event => { event.preventDefault(); if (!sending) send(); }}>
      <Field label="Your name" autoComplete="name" maxLength={80} {...answer('name')} />
      <Field label="Email" type="email" autoComplete="email" maxLength={254} spellCheck={false} {...answer('email')} />
      <Field label="Message" as="textarea" rows={5} maxLength={2000} {...answer('message')} />
      <Trap value={trap} onChange={setTrap} />
      <PrivacyNote form="contact" />
      <div className="nav">
        {failed && (
          <p className="err" role="alert">
            Your message didn’t send. {failed} Nothing was lost: try again, or email{' '}
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
          </p>
        )}
        <button className="next" type="submit" aria-disabled={sending || undefined}>{sending ? 'Sending…' : 'Send message'}</button>
      </div>
    </form>
  );
}
