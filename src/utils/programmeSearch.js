// Searching the University of Auckland programme list (used by ProgrammePicker, and tested on its own).
// Matching ignores case, accents and punctuation, every typed word must match, and short forms such as
// "bcom" or "llb" (PROGRAMME_ALIASES) work. Results are ordered best match first.
import { UOA_PROGRAMMES, PROGRAMME_ALIASES } from '../data/uoaProgrammes';

// "Bachelor of Laws (Honours)" -> "bachelor of laws honours"
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Built once: every programme with its group and a normalised search text (name + short forms).
// A conjoint matches the short form of either of its parts.
export const PROGRAMME_INDEX = UOA_PROGRAMMES.flatMap((g, gi) =>
  [...g.items].sort((a, b) => a.localeCompare(b)).map(name => {
    const aliases = name.split('/').flatMap(part => PROGRAMME_ALIASES[part] || []).map(norm);
    const n = norm(name);
    return { name, group: g.group, gi, n, hay: `${n} ${aliases.join(' ')}`, aliases };
  }),
);

const BY_NORM = new Map(PROGRAMME_INDEX.map(p => [p.n, p.name]));

// The programme whose full name is exactly what was typed (ignoring case and punctuation), or undefined.
export const exactProgramme = query => BY_NORM.get(norm(query));

// Programmes matching `query`, best first; null for an empty query (the caller shows the whole list).
// Order: a name or short form that starts with the query, then matches at the start of words, then the rest;
// among equals the group order in the data file (bachelor's first, since most members are undergrads),
// then the shortest name, so "Bachelor of Science" beats its conjoints.
export function searchProgrammes(query) {
  const q = norm(query);
  if (!q) return null;
  const tokens = q.split(' ');
  const wordStart = (hay, t) => hay.startsWith(t) || hay.includes(` ${t}`);
  return PROGRAMME_INDEX
    .filter(p => tokens.every(t => p.hay.includes(t)))
    .map(p => {
      let score = 2;
      if (p.n.startsWith(q) || p.aliases.includes(q)) score = 0;
      else if (tokens.every(t => wordStart(p.hay, t))) score = 1;
      return { ...p, score };
    })
    .sort((a, b) => a.score - b.score || a.gi - b.gi || a.name.length - b.name.length || a.name.localeCompare(b.name));
}
