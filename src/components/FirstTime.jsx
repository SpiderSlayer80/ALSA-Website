// "First time?": five worries, written as messages. Pick one: the photo changes, and the club writes back after a moment.
// On a laptop all five stand next to the photo. On a phone the picked one goes up into the chat as your own message, and
// the other four wait under the answer, so the whole of it is on the screen at once.
// The worries, the answers and their photos are WORRIES in src/data/site.js.
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WORRIES } from '../data/site';
import { motion } from '../utils/motion';
import lion from '../art/lion.svg';
import Photo from './Photo';

const TYPING = 500; // how long the club takes to write back
const LATE = 1700; // the answer to "What if I'm late?" is late too
const LAST = WORRIES.length - 1;

export default function FirstTime() {
  const [now, setNow] = useState(0);
  const [rest, setRest] = useState(() => WORRIES.map((_, i) => i).slice(1)); // the others, in the order they lie in on a phone
  const [typing, setTyping] = useState(false);
  const [asked, setAsked] = useState([0]); // the worries picked so far, the newest last. Only their photos are loaded
  const [here, setHere] = useState([]); // whose photo has arrived
  const [said, setSaid] = useState(''); // the answer, for a screen reader
  const labels = useRef([]);
  const move = useRef(null); // where a worry lay when it was picked, and which one it takes over from
  const shown = [...asked].reverse().find(i => here.includes(i)) ?? asked[0]; // the old photo stays until the new one is here

  useEffect(() => {
    if (!typing) return undefined;
    const timer = setTimeout(() => setTyping(false), now === LAST ? LATE : TYPING);
    return () => clearTimeout(timer);
  }, [typing, now]);

  const pick = i => {
    move.current = { start: labels.current[i].getBoundingClientRect(), last: now };
    setNow(i);
    setRest(list => list.map(k => (k === i ? now : k))); // the last one takes its place, and the others stay where they are
    setAsked(list => [...list.filter(k => k !== i), i]);
    setTyping(motion.on);
    setSaid(WORRIES[i].reply.join(' '));
  };

  // On a phone the picked worry travels from where it lay up into the chat. On a laptop it stays put.
  useLayoutEffect(() => {
    if (!move.current) return;
    const { start, last } = move.current;
    move.current = null;
    const label = labels.current[now];
    const end = label.getBoundingClientRect();
    const x = start.left + start.width / 2 - end.left - end.width / 2;
    const y = start.top + start.height / 2 - end.top - end.height / 2;
    if (Math.abs(x) + Math.abs(y) < 2) return;
    label.scrollIntoView({ block: 'nearest', behavior: motion.on ? 'smooth' : 'auto' }); // in case the chat is above the screen
    if (motion.on) {
      label.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.3, 1)' });
      labels.current[last].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); // back in the block
    }
  }, [now]);

  return (
    <section className="first" id="about" aria-labelledby="about-title">
      <div className="chat" role="radiogroup" aria-labelledby="about-title">
        <h2 id="about-title">First time?</h2>
        {WORRIES.map(({ worry }, i) => (
          <label
            key={worry}
            className="worry"
            ref={node => { labels.current[i] = node; }}
            data-on={i === now || undefined}
            style={{ '--at': rest.indexOf(i) + 2 }} // its turn on a phone: 1 is the picked one, then the answer, then the others
          >
            <input type="radio" name="worry" checked={i === now} onChange={() => pick(i)} />
            <span>{worry}</span>
          </label>
        ))}
        <div className="answer">
          <div className="pics">
            {WORRIES.map(({ photo, x, y }, i) => asked.includes(i) && (
              <Photo
                key={photo}
                name={photo}
                x={x}
                y={y}
                sizes="58vw"
                data-on={i === shown || undefined}
                aria-hidden={i !== shown || undefined}
                onLoad={() => setHere(list => (list.includes(i) ? list : [...list, i]))}
              />
            ))}
          </div>
          <div className="reply">
            <img src={lion} alt="" width="52" height="52" />
            <div>
              {WORRIES.map(({ worry, reply }, i) => (
                <p key={worry} data-on={(i === now && !typing) || undefined}>
                  {reply.map((line, k) => <Fragment key={line}>{k > 0 && ' '}<span>{line}</span></Fragment>)}
                </p>
              ))}
              {typing && <p className="typing" data-on aria-hidden="true"><i /><i /><i /></p>}
            </div>
          </div>
        </div>
      </div>
      <p className="vh" role="status">{said}</p>
    </section>
  );
}
