// "Made by students, between lectures": the committee, team by team, with their photos, and the past committees. Names
// and roles are TEAM and PAST_COMMITTEES in src/data/site.js, the photos are in src/Photos/team/ (added with
// `npm run portrait`, see README.md).
import { TEAM, PAST_COMMITTEES } from '../data/site';
import { portraitFile } from '../utils/portraitFile';

const FILES = import.meta.glob('../Photos/team/*.webp', { eager: true, import: 'default', query: '?url' });

// Somebody without a photo gets the first letter of their name.
function Face({ name }) {
  const src = FILES[`../Photos/team/${portraitFile(name)}.webp`];
  return (
    <span className="face">
      {src
        ? <img src={src} alt="" width="480" height="600" loading="lazy" decoding="async" />
        : <span aria-hidden="true">{name[0]}</span>}
    </span>
  );
}

// "Co-ordinator" stays whole on a line break.
const whole = role => role.split(/(\S+-\S+)/).map((part, i) => (i % 2 ? <span key={i}>{part}</span> : part));

const years = PAST_COMMITTEES.map(committee => committee.year);
const range = `${Math.min(...years)} to ${Math.max(...years)}`;

export default function Team() {
  return (
    <section className="team" id="team" aria-labelledby="team-title">
      <div className="teams">
        <h2 id="team-title">Made by students, between lectures</h2>
        {TEAM.map(({ team, people }) => (
          <div key={team}>
            <h3>{team}</h3>
            <ul>
              {people.map(({ name, role }) => (
                <li key={name}>
                  <Face name={name} />
                  <b>{name}</b>{role && <> <span className="role">{whole(role)}</span></>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <details>
        <summary>Past committees <b>{range}</b></summary>
        <div className="years">
          {PAST_COMMITTEES.map(committee => (
            <section key={committee.year}>
              <h3>{committee.year}</h3>
              <dl>
                {committee.people.map(person => (
                  <div key={person.name + person.role}>
                    <dt>{person.role}</dt>
                    <dd>{person.name}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </details>
    </section>
  );
}
