// "Say hi": the words sit behind the Auckland towers at the bottom of the page, with the next date and the links.
// The next date comes from NEXT in src/data/tickets.js and the contact details from SITE in src/data/site.js.
import { SITE } from '../data/site';
import { NEXT } from '../data/tickets';
import { FacebookIcon, InstagramIcon, MailIcon } from './icons';
import cityWide from '../art/end-city.webp';
import cityWideSmall from '../art/end-city-s.webp';
import cityTall from '../art/end-city-tall.webp';
import cityTallSmall from '../art/end-city-tall-s.webp';

const LINKS = [
  { name: 'Instagram', href: SITE.instagram, Icon: InstagramIcon, away: true },
  { name: 'Facebook', href: SITE.facebook, Icon: FacebookIcon, away: true },
  { name: 'Email', href: `mailto:${SITE.email}`, Icon: MailIcon },
];

export default function Footer() {
  return (
    <footer className="end" aria-labelledby="footer-title">
      <div className="place">
        <div className="sky" aria-hidden="true" />
        <h2 id="footer-title"><span>Say</span> <span>hi</span></h2>
        <picture>
          <source
            media="(max-aspect-ratio: 1/1) and (max-width: 599px)"
            srcSet={`${cityTallSmall} 820w, ${cityTall} 1300w`}
            sizes="100vw"
            width="1300"
            height="1315"
          />
          <img
            src={cityWideSmall}
            srcSet={`${cityWideSmall} 1600w, ${cityWide} 2400w`}
            sizes="(max-aspect-ratio: 8/5) 100vw, min(80vw, 158svh)"
            width="1600"
            height="988"
            loading="lazy"
            decoding="async"
            alt="Auckland in the evening. A waka ama crew paddles past the Sky Tower and the city."
          />
        </picture>
      </div>
      <div className="out">
        <p className="until">{`Until ${NEXT.when}. See you at ${NEXT.at}.`}</p>
        <ul>
          {LINKS.map(({ name, href, Icon, away }) => (
            <li key={name}>
              <a href={href} title={name} {...(away && { target: '_blank', rel: 'noreferrer' })}>
                <Icon size={28} /><span className="vh">{name}{away && ' (opens in a new tab)'}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="who">Auckland Lankan Students Association, a student club at Waipapa Taumata Rau, University of Auckland.</p>
      </div>
    </footer>
  );
}
