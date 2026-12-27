// The sponsors' banners and logos, whole and big enough to read. They are SPONSORS in src/data/site.js, the pictures are
// in src/sponsors/. `trim` cuts the empty margin off a picture and says how big it is (see vite.config.js).
import { SPONSORS } from '../data/site';
import { useSheets } from '../context/SheetContext';

const PICTURES = import.meta.glob('../sponsors/*.{jpg,jpeg,png,webp}', { eager: true, query: '?w=1000&trim', import: 'default' });

function Sponsor({ name, picture, offers, logo, url }) {
  const file = PICTURES[`../sponsors/${picture}`];
  if (!file) return <li><b>{name}</b></li>; // no picture yet, or its name is misspelt: the name still gets its thanks
  const { src, width, height } = file;
  const image = <img src={src} width={width} height={height} alt={offers ? `${name}: ${offers}` : name} loading="lazy" decoding="async" />;
  // a picture about as tall as it is wide gets two rows
  const kind = [logo && 'logo', width / height < 1.5 && 'tall'].filter(Boolean).join(' ');
  return (
    <li className={kind || undefined}>
      {url ? <a href={url} target="_blank" rel="noreferrer">{image}<span className="vh">, opens in a new tab</span></a> : image}
    </li>
  );
}

export default function Sponsors() {
  const { openAsk } = useSheets();
  return (
    <section className="sponsors" id="sponsors" aria-labelledby="sponsors-title">
      <h2 id="sponsors-title">Thanks to our sponsors</h2>
      <ul>{SPONSORS.map(sponsor => <Sponsor key={sponsor.name} {...sponsor} />)}</ul>
      <button className="btn line" type="button" onClick={openAsk}>Sponsor us</button>
    </section>
  );
}
