// The club's content in src/data/site.js: every promise the site makes about it is checked here, so a typo
// in a filename, a duplicate event id or a half-edited hero fails loudly instead of breaking the page.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  SITE, EVENTS, TEAM, FAQ, SPONSORS, GALLERY_EVENTS, MEMBERSHIP_TIERS, UNIVERSITIES, HERO_CHAPTERS, HERO_WALL,
  NAV_LINKS, FOOTER_NAV, PAGE_SECTIONS, CONTACT_INFO, PILLARS,
} from '../src/data/site.js';

const src = (...p) => path.join(process.cwd(), 'src', ...p);
const exists = (...p) => fs.existsSync(src(...p));

describe('site config', () => {
  it('has the basics', () => {
    expect(SITE.name).toBe('ALSA');
    expect(SITE.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(SITE.sheetsUrl).toMatch(/^https:\/\/script\.google\.com\/macros\/s\//);
  });
  it('uses a TEST Stripe key until the live one is set on purpose', () => expect(SITE.stripeKey.startsWith('pk_')).toBe(true));
  it('never commits a secret key', () => expect(JSON.stringify(SITE)).not.toMatch(/sk_(live|test)_|rk_(live|test)_/));
  it('keeps the universities list in the shape the form expects', () => {
    expect(UNIVERSITIES).toHaveLength(3);
    expect(UNIVERSITIES[0]).toBe('University of Auckland');
  });
});

describe('events', () => {
  it('have unique, stable ids and valid dates', () => {
    const ids = EVENTS.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of EVENTS) {
      expect(e.id).toMatch(/^[a-z0-9-]+$/);
      expect(e.dateISO).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(e.dateISO))).toBe(false);
      expect(e.title && e.time && e.location && e.description).toBeTruthy();
    }
  });
  it('point at posters that exist', () => {
    for (const e of EVENTS.filter(e => e.poster)) expect(exists('event posters', e.poster), e.poster).toBe(true);
  });
});

describe('gallery', () => {
  it('has a cover that exists for every event, and the years add up', () => {
    for (const g of GALLERY_EVENTS) {
      expect(exists('Covers', path.basename(g.photo)), g.photo).toBe(true);
      expect(g.date).toMatch(/\d{4}$/);          // written the same way everywhere: "5 June 2026"
      expect(String(g.year)).toBe(g.date.slice(-4));
    }
    const titles = GALLERY_EVENTS.map(g => g.title + g.year);
    expect(new Set(titles).size).toBe(titles.length);
  });
  it('is newest first', () => {
    const years = GALLERY_EVENTS.map(g => g.year);
    expect([...years].sort((a, b) => b - a)).toEqual(years);
  });
});

describe('team and sponsors', () => {
  it('every member has a photo that exists and a face position', () => {
    for (const m of TEAM) {
      expect(exists('exec photos', m.photo), m.photo).toBe(true);
      expect(m.face && m.face.x >= 0 && m.face.x <= 100 && m.face.y >= 0 && m.face.y <= 100 && m.face.size > 0, m.name).toBe(true);
      expect(m.name && m.role && m.group).toBeTruthy();
    }
  });
  it('sponsors have logos that exist', () => {
    for (const s of SPONSORS.filter(s => s.photo)) expect(exists('sponsors', s.photo), s.photo).toBe(true);
  });
});

describe('membership, FAQ and links', () => {
  it('has Full and Social tiers with perks', () => {
    expect(MEMBERSHIP_TIERS.map(t => t.id).sort()).toEqual(['full', 'social']);
    for (const t of MEMBERSHIP_TIERS) expect(t.perks.length).toBeGreaterThan(2);
  });
  it('states the same price everywhere', () => {
    const full = MEMBERSHIP_TIERS.find(t => t.id === 'full');
    expect(full.price).toBe('$10');
    expect(FAQ.some(f => /NZD \$10/.test(f.a))).toBe(true);
  });
  it('FAQ answers are filled in', () => { for (const f of FAQ) { expect(f.q.endsWith('?')).toBe(true); expect(f.a.length).toBeGreaterThan(20); } });
  it('every nav and footer link points at a real section', () => {
    const sections = new Set(PAGE_SECTIONS.map(s => '#' + s));
    for (const l of [...NAV_LINKS, ...FOOTER_NAV.flatMap(c => c.links)]) expect(sections.has(l.href), l.href).toBe(true);
  });
  it('contact rows have a value and a link', () => { for (const c of CONTACT_INFO) { expect(c.value).toBeTruthy(); expect(c.href).toBeTruthy(); } });
  it('pillar icons exist in the icon set', () => {
    const icons = fs.readFileSync(src('components', 'About.jsx'), 'utf8');
    for (const p of PILLARS) expect(icons.includes(`${p.icon}:`), p.icon).toBe(true);
  });
});

describe('hero', () => {
  const tiles = HERO_WALL.flat();
  it('story chapters are three short lines with a valid gold line', () => {
    expect(HERO_CHAPTERS.length).toBeGreaterThanOrEqual(3);
    for (const c of HERO_CHAPTERS) {
      const lines = c.title.split('|');
      expect(lines).toHaveLength(3);
      for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(10); // fits a phone at poster size
      expect(c.accent).toBeGreaterThanOrEqual(0); expect(c.accent).toBeLessThan(3);
    }
  });
  it('every wall slot is a different photograph, and the file exists', () => {
    expect(tiles).toHaveLength(24);
    const files = tiles.map(t => t.photo);
    expect(new Set(files).size).toBe(files.length);
    for (const f of files) expect(exists('Photos', f), f).toBe(true);
  });
  it('every photo has alt text and a shape', () => {
    for (const t of tiles) { expect(t.alt.length).toBeGreaterThan(20); expect(['4 / 5', '1 / 1', '4 / 3']).toContain(t.ar); }
  });
  it('each column is tall enough to cover the screen while it drifts', () => {
    const height = { '4 / 5': 1.25, '1 / 1': 1, '4 / 3': 0.75 };
    for (const col of HERO_WALL) expect(col.reduce((s, t) => s + height[t.ar], 0)).toBeGreaterThanOrEqual(6.2);
  });
  it('has no unused hero photos lying around', () => {
    const used = new Set(tiles.map(t => t.photo));
    for (const f of fs.readdirSync(src('Photos')).filter(f => f.startsWith('hero-'))) expect(used.has(f), f).toBe(true);
  });
});
