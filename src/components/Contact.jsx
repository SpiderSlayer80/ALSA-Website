import { useState } from 'react';
import { motion } from 'framer-motion';
import { CONTACT_INFO, SITE } from '../data/site';
import { useToast } from '../context/ToastContext';
import emailIcon     from '../svg icons/gmail.svg';
import instagramIcon from '../svg icons/instagram.svg';
import facebookIcon  from '../svg icons/facebook.svg';
import lionMark from '../Logos/logo lion face.png?w=720';
import { ArrowRightIcon } from './icons';
import LazyImg from './LazyImg';
import { isValidEmail } from '../utils/validation';
import { postToScript } from '../utils/submit';
import PrivacyNote from './PrivacyNote';

const ICONS = { email: emailIcon, instagram: instagramIcon, facebook: facebookIcon };

export default function Contact() {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState(''); // what went wrong with the last send, if anything
  const [trap, setTrap] = useState('');     // honeypot: hidden from people, filled in by bots
  const [sent, setSent] = useState(null); // { name, email } after a successful send

  function setField(key, value) {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  const errProps = key => (errors[key] ? { 'aria-invalid': true, 'aria-describedby': `contact-err-${key}` } : {});
  const fieldError = key => (errors[key] ? <div className="fg-err" id={`contact-err-${key}`} role="alert">{errors[key]}</div> : null);

  async function sendContact() {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter your name.';
    if (!form.email.trim()) errs.email = 'Enter your email so we can reply.';
    else if (!isValidEmail(form.email)) errs.email = 'That email doesn\'t look right. Check for a missing @ or dot.';
    if (!form.message.trim()) errs.message = 'Write a short message.';
    setErrors(errs);
    const keys = Object.keys(errs);
    if (keys.length) {
      toast.error(keys.length === 1 ? 'One field needs your attention.' : `${keys.length} fields need your attention.`);
      const el = document.getElementById(`contact-${keys[0]}`);
      if (el) el.focus();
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
    setForm({ name: '', email: '', message: '' });
  }

  return (
    <section id="contact" className="contact t-bright">
      <LazyImg src={lionMark} alt="" className="contact-lion" aria-hidden="true" />
      <div className="lattice" aria-hidden="true" />
      <div className="contact-layout">
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="sec-h">Get in touch</h2>
          <p className="ci-desc">
            A membership question, an event idea, a sponsorship pitch, or something you
            are not sure who to ask about. The committee reads every message.
          </p>
          <div className="ci-list">
            {CONTACT_INFO.map((item, i) => (
              <motion.div
                key={item.label}
                className="ci-row"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.06 }}
              >
                <div className="ci-icon">
                  <img src={ICONS[item.icon]} alt="" width="22" height="22" />
                </div>
                <div className="ci-b">
                  <strong>{item.label}</strong>
                  {item.href ? (
                    <a href={item.href} {...(item.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
                      {item.value}
                    </a>
                  ) : (
                    <span>{item.value}</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="cf-wrap"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <h3>Send a message</h3>
          {sent ? (
            <div className="cf-sent" role="status">
              <p><strong>Message sent.</strong> Thanks {sent.name}. We'll reply to {sent.email} soon.</p>
              <button type="button" className="btn-next" onClick={() => setSent(null)}>Send another message</button>
            </div>
          ) : (
          <form className="cf-form" noValidate onSubmit={e => { e.preventDefault(); sendContact(); }}>
            {failed && (
              <div className="fg-err cf-fail" role="alert">
                Your message didn't send. {failed} Nothing was lost: try again, or email us at <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
              </div>
            )}
          <div className="fg">
            <label htmlFor="contact-name">Your name *</label>
            <input id="contact-name" autoComplete="name" maxLength={80} type="text" placeholder="Full name" value={form.name} onChange={e => setField('name', e.target.value)} {...errProps('name')} />
            {fieldError('name')}
          </div>
          <div className="fg">
            <label htmlFor="contact-email">Email address *</label>
            <input id="contact-email" autoComplete="email" maxLength={254} type="email" placeholder="your@email.com" value={form.email} onChange={e => setField('email', e.target.value)} {...errProps('email')} />
            {fieldError('email')}
          </div>
          <div className="fg">
            <label htmlFor="contact-message">Message *</label>
            <textarea id="contact-message" maxLength={2000} placeholder="How can we help?" value={form.message} onChange={e => setField('message', e.target.value)} {...errProps('message')} />
            {fieldError('message')}
          </div>
          <input className="hp-field" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={e => setTrap(e.target.value)} />
          <PrivacyNote form="contact" />
          <motion.button
            className="cf-send"
            type="submit"
            disabled={sending}
            whileHover={{ scale: sending ? 1 : 1.02 }}
            whileTap={{ scale: sending ? 1 : 0.98 }}
          >
            {sending ? 'Sending…' : <>Send message <ArrowRightIcon /></>}
          </motion.button>
          </form>
          )}
        </motion.div>
      </div>
    </section>
  );
}
