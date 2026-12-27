// The opening. A greeting in three languages sits inside one big frame of movie film, and photos from past events run
// by on the strips next to it. The words and photos are in HERO in src/data/site.js, the movement in
// src/behaviours/hero.js.
import { useState } from 'react';
import { HERO } from '../data/site';
import { PHOTOS } from '../data/photos';
import { useSheets } from '../context/SheetContext';
import useBehaviour from '../hooks/useBehaviour';
import start from '../behaviours/hero';
import { smallPhotoUrl } from '../utils/photoUrl';
import NextTicket from './NextTicket';

const [FIRST] = HERO.greetings;

// Two plain strips, for browsers that cannot draw the film. Each has its photos twice, so it can run round.
function PlainStrips() {
  return [0, 1].map(strip => {
    const photos = HERO.photos.filter((_, i) => i % 2 === strip);
    return (
      <div className="plain" aria-hidden="true" key={strip}>
        <div>
          {[...photos, ...photos].map(({ photo, y }, i) => (
            <img key={i} src={smallPhotoUrl(photo)} alt="" decoding="async" style={{ objectPosition: `50% ${y}%` }} />
          ))}
        </div>
      </div>
    );
  });
}

export default function Hero() {
  const { openJoin } = useSheets();
  const [plain, setPlain] = useState(false);
  const ref = useBehaviour(start, { onPlain: () => setPlain(true) });

  return (
    <section className="hero" id="home" ref={ref} aria-labelledby="home-title">
      <div className="say">
        <h1 id="home-title">
          <span className="hi" aria-hidden="true" translate="no"><b lang={FIRST.lang}>{FIRST.word}</b></span>
          <span className="vh">{HERO.greetings.map(greeting => greeting.said).join(', ')}. </span>
          <span className="intro">{HERO.intro}</span>
        </h1>
        <p className="quote">“You had us at <span className="said">{FIRST.said}</span>.”</p>
        <div className="act">
          <button className="btn" type="button" onClick={() => openJoin()}>Join ALSA</button>
          <NextTicket />
        </div>
      </div>
      <div
        className={plain ? 'film flat' : 'film'}
        role="group"
        aria-label={`Photos from our events, running past on movie film.${plain ? '' : ' Drag it, or use the arrow keys.'}`}
        tabIndex={plain ? undefined : 0}
      >
        <ul className="vh">{HERO.photos.map(({ photo }) => <li key={photo}>{PHOTOS[photo].alt}</li>)}</ul>
        {plain && <PlainStrips />}
      </div>
    </section>
  );
}
