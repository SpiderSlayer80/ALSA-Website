// Footer — site footer with three areas:
//   • A pointer to the Join form, where members opt in to event emails
//     (the old footer "Subscribe" box showed a success toast but sent nothing, so it was removed)
//   • Brand blurb, social icon links, and two-column FOOTER_NAV link groups
//   • Copyright bar with credit
import { motion } from 'framer-motion';
import { SITE, FOOTER_NAV } from '../data/site';
import logoLion from '../Logos/logo full lion.png';
import instagramIcon from '../svg icons/instagram.svg';
import facebookIcon  from '../svg icons/facebook.svg';
import gmailIcon     from '../svg icons/gmail.svg';
import nzFlag        from '../flags/New Zealand flag.svg';
import lkFlag        from '../flags/Sri Lankan flag.svg';
import { ArrowRightIcon } from './icons';

export default function Footer() {
  return (
    <footer>
      <div className="footer-inner">
        <motion.div
          className="footer-cta"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div>
            <h3>Hear about events first</h3>
            <p>Social is free and Full is NZD $10 a year. Tick the email box when you join and we'll tell you when something's on.</p>
          </div>
          <a href="#join" className="btn-g">
            Join ALSA <ArrowRightIcon />
          </a>
        </motion.div>

        <div className="footer-top">
          <div>
            <div className="footer-brand"><img src={logoLion} alt="" className="footer-lion" width="65" height="48" loading="lazy" decoding="async" />{SITE.name}</div>
            <p className="footer-tagline">
              {SITE.fullName}. Uniting Sri Lankan students across Auckland.
            </p>
            <div className="footer-flags" aria-hidden="true">
              <img src={lkFlag} alt="" className="footer-flag" loading="lazy" decoding="async" />
              <img src={nzFlag} alt="" className="footer-flag" loading="lazy" decoding="async" />
            </div>
            <div className="fsocs" style={{ marginTop: '20px' }}>
              <a href={SITE.instagram} className="fsoc" target="_blank" rel="noreferrer" aria-label="Instagram">
                <img loading="lazy" decoding="async" src={instagramIcon} alt="Instagram" />
              </a>
              <a href={SITE.facebook} className="fsoc" target="_blank" rel="noreferrer" aria-label="Facebook">
                <img loading="lazy" decoding="async" src={facebookIcon} alt="Facebook" />
              </a>
              <a href={`mailto:${SITE.email}`} className="fsoc" aria-label="Email">
                <img loading="lazy" decoding="async" src={gmailIcon} alt="Email" />
              </a>
            </div>
          </div>
          <div className="footer-nav">
            {FOOTER_NAV.map(col => (
              <div key={col.heading} className="fnc">
                <h4>{col.heading}</h4>
                <ul>
                  {col.links.map(link => (
                    <li key={link.label}>
                      <a href={link.href}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <hr className="footer-hr" />
        <div className="footer-bottom">
          <p className="footer-hello" aria-hidden="true"><span lang="si">ආයුබෝවන්</span><span lang="ta">வணக்கம்</span><span lang="en">Welcome</span></p>
          <p className="footer-copy">© {SITE.year} {SITE.fullName}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
