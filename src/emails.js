// Fills in emails.html. Opening a link only shows a button, because mail scanners open links too: nothing changes
// until somebody presses it.
import { SITE } from './data/site.js';
import { readEmailLink } from './utils/emailLink.js';
import { postToScript } from './utils/submit.js';

const WORDS = {
  confirm: {
    title: 'Get event emails',
    button: 'Yes, email me about events',
    done: ['You’re on the list', 'We’ll email you when a new event is announced.'],
  },
  unsubscribe: {
    title: 'Stop event emails',
    button: 'Unsubscribe me',
    done: ['You’re unsubscribed', 'You won’t get any more event emails.'],
  },
};
const BAD_LINK = ['That link didn’t work', 'Reply to any ALSA email and we’ll sort it out.'];

const heading = document.querySelector('h1');
const text = document.getElementById('text');
const button = document.querySelector('button');

function show(title, words) {
  heading.textContent = title;
  text.textContent = words;
}

function start() {
  const link = readEmailLink(window.location.hash);
  button.hidden = !link;
  if (!link) return show(...BAD_LINK);

  const words = WORDS[link.action];
  show(words.title, link.email);
  button.textContent = words.button;
  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    button.textContent = 'One moment…';
    const { status } = await postToScript(SITE.sheetsUrl, link, { retryNetwork: true });
    if (status === 'unknown') {
      text.textContent = 'That didn’t go through. Check your internet and try again.';
      button.textContent = 'Try again';
      button.disabled = false;
      return;
    }
    button.hidden = true;
    show(...(status === 'saved' ? words.done : BAD_LINK));
    heading.focus();
  };
}

window.addEventListener('hashchange', start); // a second link opened in the same tab
start();
