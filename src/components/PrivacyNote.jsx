// What the forms collect and why, next to the forms themselves. Keep it in step with apps-script.gs.
import { SITE } from '../data/site';

export default function PrivacyNote({ form }) {
  return (
    <details className="privacy">
      <summary><span className="pen">What happens to your details</span></summary>
      {form === 'join' ? (
        <p>
          The ALSA committee stores what you enter here in a private Google Sheet, to run your membership and, only if
          you ask and confirm, to email you about events. Card details go straight to Stripe; we never see or store
          them.
        </p>
      ) : (
        <p>Your name, email and message are stored in a private Google Sheet and emailed to the committee so we can reply.</p>
      )}
      <p>
        To see, correct or delete your details, email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </details>
  );
}
