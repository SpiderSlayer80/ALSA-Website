// "Sign up": two big words, the two ways in, and a photo of everyone. What each membership includes is said in the form
// the buttons open, so this stays short. The memberships are MEMBERSHIP_TIERS in src/data/site.js.
import { MEMBERSHIP_TIERS } from '../data/site';
import { useSheets } from '../context/SheetContext';
import Photo from './Photo';

export default function Join() {
  const { openJoin } = useSheets();
  return (
    <section className="join" id="join" aria-labelledby="join-title">
      <div className="ways">
        <h2 id="join-title">Sign up</h2>
        {MEMBERSHIP_TIERS.map(({ id, button, price, period }) => (
          <button key={id} className={period ? 'btn line' : 'btn navy'} type="button" onClick={() => openJoin(id)}>
            {button}{period && `, ${price} ${period}`}
          </button>
        ))}
      </div>
      <Photo name="all20" sizes="54vw" phone={100} />
    </section>
  );
}
