// The button that names the next event. It is torn off the first ticket in src/data/tickets.js and goes to "Coming up".
import { NEXT } from '../data/tickets';

export default function NextTicket({ onClick }) {
  return (
    <a className="next-ticket" href="#events" onClick={onClick}>
      <span><small>Next event</small>{NEXT.name}</span>
      <i>{NEXT.short}</i>
    </a>
  );
}
