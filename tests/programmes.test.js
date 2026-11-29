// The University of Auckland programme list, its search, and the "Part / Stage / Year" question.
import { describe, it, expect } from 'vitest';
import { UOA_PROGRAMMES, PROGRAMME_ALIASES, stagesFor, stageQuestion, NOT_LISTED, isProgrammeChoice } from '../src/data/uoaProgrammes.js';
import { searchProgrammes, exactProgramme, norm, PROGRAMME_INDEX } from '../src/utils/programmeSearch.js';

const all = UOA_PROGRAMMES.flatMap(g => g.items);
const top = q => searchProgrammes(q)[0]?.name;
const labels = name => stagesFor(name).options.map(o => o.label);

describe('programme list', () => {
  it('has no duplicates, blanks or stray whitespace', () => {
    expect(new Set(all).size).toBe(all.length);
    for (const n of all) {
      expect(n).toBe(n.trim());
      expect(n.length).toBeGreaterThan(5);
    }
  });
  it('every short form points at a real programme or a part of a conjoint', () => {
    const parts = new Set(all.flatMap(n => n.split('/')));
    for (const key of Object.keys(PROGRAMME_ALIASES)) expect(parts.has(key), key).toBe(true);
  });
  it('has the main degrees', () => {
    for (const n of ['Bachelor of Commerce', 'Bachelor of Science', 'Bachelor of Engineering (Honours)', 'Master of Engineering', 'Doctor of Philosophy']) expect(all).toContain(n);
  });
  it('knows its own names and the extra "not listed" choice', () => {
    expect(isProgrammeChoice('Bachelor of Arts')).toBe(true);
    expect(isProgrammeChoice(NOT_LISTED)).toBe(true);
    expect(isProgrammeChoice('Bachelor of Wizardry')).toBe(false);
  });
});

describe('searching', () => {
  it('shows everything for an empty query', () => expect(searchProgrammes('  ')).toBeNull());
  it('filters as you type, best match first', () => {
    expect(top('comm')).toBe('Bachelor of Commerce');
    expect(top('bachelor of sci')).toBe('Bachelor of Science');
    expect(searchProgrammes('comm').length).toBeGreaterThan(5);
  });
  it('understands short forms and combinations', () => {
    expect(top('bsc')).toBe('Bachelor of Science');
    expect(top('llb')).toBe('Bachelor of Laws');
    expect(top('mbchb')).toBe('Bachelor of Medicine and Bachelor of Surgery');
    expect(top('bcom llb')).toBe('Bachelor of Commerce/Bachelor of Laws');
    expect(top('phd')).toBe('Doctor of Philosophy');
  });
  it('ignores case, accents and punctuation', () => {
    expect(norm('Bachelor of Laws (Honours)')).toBe('bachelor of laws honours');
    expect(top('BACHELOR OF   COMMERCE')).toBe('Bachelor of Commerce');
    expect(top('teaching māori')).toBe('Graduate Diploma in Teaching (Māori-Medium)');
  });
  it('returns nothing for nonsense', () => expect(searchProgrammes('xyzq')).toEqual([]));
  it('finds a programme by its exact typed name', () => {
    expect(exactProgramme('bachelor of arts')).toBe('Bachelor of Arts');
    expect(exactProgramme('bachelor of')).toBeUndefined();
  });
  it('indexes every programme exactly once', () => expect(PROGRAMME_INDEX).toHaveLength(all.length));
});

describe('stage question (Part / Stage / Year)', () => {
  it('uses Parts where the programme does', () => {
    expect(stagesFor('Bachelor of Engineering (Honours)').term).toBe('Part');
    expect(labels('Bachelor of Engineering (Honours)')).toEqual(['Part I', 'Part II', 'Part III', 'Part IV', 'Already graduated']);
    expect(labels('Bachelor of Medicine and Bachelor of Surgery')).toHaveLength(7); // six Parts + graduated
    expect(labels('Bachelor of Pharmacy')[0]).toMatch(/^Part I \(first year of/);
  });
  it('uses Stages for Health Sciences and years for most others', () => {
    expect(stagesFor('Bachelor of Health Sciences').term).toBe('Stage');
    expect(labels('Bachelor of Commerce')).toEqual(['Year 1', 'Year 2', 'Year 3', 'Already graduated']);
    expect(labels('Bachelor of Science (Honours)')).toEqual(['Honours year', 'Already graduated']);
  });
  it('gives conjoints, postgraduates and unknown programmes sensible choices', () => {
    expect(labels('Bachelor of Arts/Bachelor of Laws')).toContain('Year 6 or later');
    expect(labels('Master of Science')).toContain('Year 3 or later');
    expect(labels('Doctor of Philosophy')).toContain('Year 5 or later');
    expect(stagesFor('').term).toBe('Year');
  });
  it('every choice has a value, a label, and "Already graduated" is last', () => {
    for (const n of all) {
      const { options } = stagesFor(n);
      expect(options.at(-1).value).toBe('Graduated');
      for (const o of options) { expect(o.value).toBeTruthy(); expect(o.label).toBeTruthy(); }
    }
  });
  it('words the question to match', () => {
    expect(stageQuestion('Part')).toBe('Which Part are you in?');
    expect(stageQuestion('Stage')).toBe('Which Stage are you in?');
    expect(stageQuestion('Year')).toBe('Which year are you in?');
  });
});
