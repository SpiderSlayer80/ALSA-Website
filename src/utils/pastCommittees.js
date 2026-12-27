// Turns the photos in src/past execs/{year}/ into the Hall of Fame's list of committees. The file name says who it is:
//   "Name - Role (Year).jpg"  → one person (2020–2022)
//   "TeamName Year.jpg"       → a team's group photo (2023 on)

// Order roles for individual-format years so leadership shows up first.
const ROLE_RANK = [
  'president', 'co-president', 'vice president',
  'secretary', 'treasurer',
  'events manager', 'social media manager', 'marketing manager',
];

// Sort group-photo years' team panels in a sensible order.
const TEAM_RANK = ['Leadership', 'Events', 'Marketing', 'Finance'];

function parseEntry(filename) {
  const noExt = filename.replace(/\.[^.]+$/, '');
  const cleaned = noExt
    .replace(/\s*\(\d{4}\)\s*$/, '')   // "(2020)"
    .replace(/\s+\d{4}\s*$/, '')        // trailing " 2023"
    .trim();
  if (cleaned.includes(' - ')) {
    const [name, ...rest] = cleaned.split(' - ');
    return { type: 'individual', name: name.trim(), role: rest.join(' - ').trim() };
  }
  return { type: 'team', team: cleaned };
}

function rankRole(role) {
  const idx = ROLE_RANK.indexOf(role.toLowerCase());
  return idx === -1 ? 99 : idx;
}

function rankTeam(team) {
  const idx = TEAM_RANK.indexOf(team);
  return idx === -1 ? 99 : idx;
}

// `photos` is { path: url }. Returns [{ year, isFounding, members }] or [{ year, isFounding, teams }], newest first.
export function pastCommittees(photos) {
  const byYear = {};
  for (const fullPath of Object.keys(photos)) {
    const m = fullPath.match(/past execs\/(\d{4})\/([^/]+)$/);
    if (!m) continue;
    const [, yearStr, filename] = m;
    const year = Number(yearStr);
    const url = photos[fullPath];
    const entry = parseEntry(filename);
    if (!byYear[year]) byYear[year] = [];
    byYear[year].push({ ...entry, url });
  }
  return Object.keys(byYear)
    .map(Number)
    .sort((a, b) => b - a)
    .map(year => {
      const entries = byYear[year];
      const isIndividual = entries.some(e => e.type === 'individual');
      if (isIndividual) {
        return {
          year,
          isFounding: year === 2020,
          members: entries
            .filter(e => e.type === 'individual')
            .sort((a, b) => rankRole(a.role) - rankRole(b.role)),
        };
      }
      return {
        year,
        isFounding: false,
        teams: entries
          .filter(e => e.type === 'team')
          .sort((a, b) => rankTeam(a.team) - rankTeam(b.team)),
      };
    });
}
