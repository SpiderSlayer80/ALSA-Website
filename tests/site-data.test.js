// The club's content in src/data/site.js: every promise the page makes about it is checked here, so a typo in a photo
// name, a duplicate event id or an album without a link fails loudly instead of breaking the page.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  SITE, FULL_PRICE, EVENTS, TEAM, FAQ, SPONSORS, GALLERY_EVENTS, MEMBERSHIP_TIERS, UNIVERSITIES, HERO, YEAR_LINE, NAV_LINKS,
  WORRIES, PAST_COMMITTEES,
} from '../src/data/site.js';
import { PHOTOS } from '../src/data/photos.js';
import { portraitFile } from '../src/utils/portraitFile.js';
import { isDate, tickets, upcomingEvents } from '../src/utils/yearLine.js';

const exists = (...p) => fs.existsSync(path.join(process.cwd(), 'src', ...p));

describe('site config', () => {
  it('has the basics', () => {
    expect(SITE.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(SITE.sheetsUrl).toMatch(/^https:\/\/script\.google\.com\/macros\/s\//);
  });
  it('has a Stripe key that may be public', () => expect(SITE.stripeKey.startsWith('pk_')).toBe(true));
  it('never commits a secret key', () => expect(JSON.stringify(SITE)).not.toMatch(/sk_(live|test)_|rk_(live|test)_/));
  it('keeps the universities list in the shape the form expects', () => {
    expect(UNIVERSITIES).toHaveLength(3);
    expect(UNIVERSITIES[0]).toBe('University of Auckland');
  });
  it('every link in the bar points at a section', () => {
    const folder = path.join(process.cwd(), 'src/components');
    const page = fs.readdirSync(folder).map(file => fs.readFileSync(path.join(folder, file), 'utf8')).join('\n');
    for (const { href } of NAV_LINKS) expect(page, href).toMatch(new RegExp(`<section [^>]*id="${href.slice(1)}"`));
  });
});

describe('photos', () => {
  const onPage = [
    ...HERO.photos.map(p => p.photo),
    ...GALLERY_EVENTS.map(g => g.photo),
    ...YEAR_LINE.map(stop => stop.photo),
    ...WORRIES.map(w => w.photo),
  ];
  const spare = [...YEAR_LINE.map(stop => stop.bigPhoto), ...EVENTS.map(e => e.photo)].filter(Boolean);

  it('are all in photos.js, with a file in every size and a description', () => {
    for (const name of [...onPage, ...spare]) expect(PHOTOS[name], name).toBeTruthy();
    for (const [name, { w, h, alt }] of Object.entries(PHOTOS)) {
      expect(exists('Photos', 'film', `${name}.webp`), name).toBe(true);
      expect(exists('Photos', 'film', 'small', `${name}.webp`), name).toBe(true);
      if (Math.max(w, h) >= 1300) expect(exists('Photos', 'film', 'middle', `${name}.webp`), name).toBe(true);
      expect(w > 0 && h > 0 && alt.length > 10, name).toBe(true);
    }
  });
  it('are all used somewhere on the page', () => {
    const folder = path.join(process.cwd(), 'src', 'components');
    const page = fs.readdirSync(folder).map(file => fs.readFileSync(path.join(folder, file), 'utf8')).join('');
    const unused = Object.keys(PHOTOS).filter(name => ![...onPage, ...spare].includes(name) && !page.includes(`"${name}"`));
    expect(unused).toEqual([]);
  });
  it('are never shown twice', () => expect(onPage.filter((name, i) => onPage.indexOf(name) !== i)).toEqual([]));
});

describe('styles', () => {
  it('every file in src/styles is loaded by site.css', () => {
    const dir = path.join(process.cwd(), 'src', 'styles');
    const loaded = fs.readFileSync(path.join(dir, 'site.css'), 'utf8');
    for (const file of fs.readdirSync(dir).filter(f => f !== 'site.css')) expect(loaded).toContain(`@import "./${file}";`);
  });
});

describe('events', () => {
  it('have unique, stable ids and valid dates', () => {
    const ids = EVENTS.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of EVENTS) {
      expect(e.id).toMatch(/^[a-z0-9-]+$/);
      expect(e.dateISO).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(isDate(e.dateISO), `${e.dateISO} is not a real day`).toBe(true);
      expect(e.title && e.time && e.location && e.description, e.id).toBeTruthy();
    }
  });
  it('point at posters that exist', () => {
    for (const e of EVENTS.filter(e => e.poster)) expect(exists('event posters', e.poster), e.poster).toBe(true);
  });
  it('upcoming ones skip past, hidden and undated events, soonest first', () => {
    const list = [
      { title: 'b', dateISO: '2026-06-02' }, { title: 'a', dateISO: '2026-06-01' }, { title: 'past', dateISO: '2026-05-31' },
      { title: 'hidden', dateISO: '2026-07-01', hidden: true }, { title: 'none' }, { title: 'typo', dateISO: 'soon' }, { title: 'no such day', dateISO: '2027-02-30' }, null,
    ];
    expect(upcomingEvents(list, '2026-06-01').map(e => e.title)).toEqual(['a', 'b']);
  });
});

describe('tickets', () => {
  const stops = [
    { month: 3, when: 'March', name: 'Meet and Greet', at: 'the Meet and Greet', text: '', photo: 'knot20' },
    { month: 8, when: 'August', name: 'Futsal', at: 'the futsal', text: '', photo: 'nine' },
    { month: 10, when: 'October', name: 'One last stein', at: 'the last stein', text: '', photo: 'boothstrip', bigPhoto: 'boothwide' },
  ];
  const event = (title, dateISO, more) => ({ id: title.toLowerCase().replace(/ /g, '-'), title, dateISO, time: '6:00 PM', ...more });
  const names = (events, today) => tickets(events, stops, today).map(t => `${t.short}: ${t.name}`);

  it('without dates: the months, starting with the next one', () => {
    expect(names([], '2026-12-25')).toEqual(['March: Meet and Greet', 'August: Futsal', 'October: One last stein']);
    expect(names([], '2026-09-01')).toEqual(['October: One last stein', 'March: Meet and Greet', 'August: Futsal']);
  });
  it('a date replaces its month, and puts the day on the ticket', () => {
    const [first] = tickets([event('Futsal Tournament 2026', '2026-08-01')], stops, '2026-07-20');
    expect(first).toMatchObject({ name: 'Futsal', short: '1 Aug', when: '1 August', day: 1, month: 'August', weekday: 'Saturday', photo: 'nine' });
    expect(names([event('Futsal Tournament 2026', '2026-08-01')], '2026-07-20')).toHaveLength(3);
  });
  it('an event that is not one of the months gets a ticket of its own', () => {
    expect(names([event('Quiz Night', '2026-05-16')], '2026-05-01')[0]).toBe('16 May: Quiz Night');
  });
  it('once it is over it moves on to next year, and a hidden event never shows', () => {
    expect(names([event('Futsal 2026', '2026-08-01')], '2026-08-02')[0]).toBe('October: One last stein');
    expect(names([event('Quiz Night', '2026-05-16', { hidden: true })], '2026-05-01').join()).not.toContain('Quiz');
  });
  it('uses the bigger photo on the big ticket when there is one', () => {
    expect(tickets([], stops, '2026-10-01')[0].bigPhoto).toBe('boothwide');
    expect(tickets([], stops, '2026-03-01')[0].bigPhoto).toBe('knot20');
  });
  it('the year line runs in month order', () => {
    const months = YEAR_LINE.map(stop => stop.month);
    expect(months).toEqual([...months].sort((a, b) => a - b));
    for (const stop of YEAR_LINE) expect(stop.when && stop.name && stop.at && stop.text && stop.crop, stop.name).toBeTruthy();
  });
});

describe('albums', () => {
  it('have a title and a date, newest first', () => {
    const titles = GALLERY_EVENTS.map(g => g.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const g of GALLERY_EVENTS) expect(g.date).toMatch(/^\d{1,2} [A-Z][a-z]+ \d{4}$/);
    const years = GALLERY_EVENTS.map(g => Number(g.date.slice(-4)));
    expect([...years].sort((a, b) => b - a)).toEqual(years);
  });
  it('have a photo each, and a link that opens or none at all', () => {
    for (const { title, photo, albumUrl } of GALLERY_EVENTS) {
      expect(PHOTOS[photo], title).toBeTruthy();
      expect(albumUrl, title).toMatch(/^(https:\/\/|$)/);
    }
  });
});

describe('people', () => {
  it('the committee is grouped by team, and nobody is in it twice', () => {
    for (const { team, people } of TEAM) expect(team && people.length, team).toBeTruthy();
    const names = TEAM.flatMap(t => t.people.map(person => person.name));
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });
  it('only the current committee has a portrait: every file in Photos/team is published with the site', () => {
    const files = TEAM.flatMap(t => t.people.map(person => `${portraitFile(person.name)}.webp`));
    for (const file of fs.readdirSync(path.join(process.cwd(), 'src/Photos/team'))) expect(files, file).toContain(file);
  });
  it('everyone in an earlier committee has a name and a role', () => {
    for (const person of PAST_COMMITTEES.flatMap(c => c.people)) expect(person.name && person.role).toBeTruthy();
  });
  it('every sponsor has a name, and a picture that is there', () => {
    for (const { name, picture } of SPONSORS) {
      expect(name).toBeTruthy();
      expect(exists('sponsors', picture), name).toBe(true);
    }
  });
  it('the committees are listed newest first', () => {
    const years = PAST_COMMITTEES.map(c => Number(c.year));
    expect([...years].sort((a, b) => b - a)).toEqual(years);
  });
});

describe('words', () => {
  it('greets in three languages', () => expect(HERO.greetings.map(g => g.lang)).toEqual(['en', 'si', 'ta']));
  it('has a free and a paid membership, and the same price everywhere', () => {
    expect(MEMBERSHIP_TIERS.map(t => t.id).sort()).toEqual(['full', 'social']);
    for (const t of MEMBERSHIP_TIERS) expect(t.name && t.price && t.summary && t.button).toBeTruthy();
    expect(MEMBERSHIP_TIERS.find(t => t.id === 'full').price).toBe(`$${SITE.fullPrice}`);
    const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
    for (const file of ['api/create-payment-intent.js', 'apps-script.gs']) {
      expect(Number(read(file).match(/MEMBERSHIP_AMOUNT_CENTS\s*=\s*(\d+)/)[1]), file).toBe(SITE.fullPrice * 100);
    }
    for (const file of ['index.html', 'apps-script.gs']) expect(new Set(read(file).match(/NZD \$\d+/g)), file).toEqual(new Set([FULL_PRICE]));
  });
  it('says membership ends on 31 December and comes with a sticker, never "a year" or a card', () => {
    const text = JSON.stringify([FAQ, MEMBERSHIP_TIERS, WORRIES]) + fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
    expect(text).toContain('31 December');
    expect(text).toContain('membership sticker');
    expect(text).not.toMatch(/\$\d+( a|\/| per )year|(member|membership|ALSA) card/i);
  });
  it('answers every question, and the bold words are in the answer', () => {
    for (const { q, a, bold } of FAQ) {
      expect(q).toMatch(/\?$/);
      expect(a.length, q).toBeGreaterThan(20);
      for (const words of bold) expect(a, words).toContain(words);
    }
  });
});
