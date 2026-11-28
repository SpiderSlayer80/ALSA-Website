// ProgrammePicker — "What are you studying?" for University of Auckland students.
// A searchable list (WAI-ARIA combobox) of every UoA programme in src/data/uoaProgrammes.js.
// Typing filters the list as you go and highlights the match; short forms like "bcom" or "llb"
// work; arrow keys move, Enter picks, Escape closes. "My programme isn't listed" is always last,
// so nobody gets stuck. Motion: the list opens with a short ease-out from its top edge; moving
// through it with the keyboard is instant (it happens dozens of times a session).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { UOA_PROGRAMMES, PROGRAMME_ALIASES } from '../data/uoaProgrammes';
import { ChevronDownIcon } from './icons';

export const NOT_LISTED = "My programme isn't listed";

const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Built once: every programme with its group and a normalised search text (name + short forms).
const INDEX = UOA_PROGRAMMES.flatMap((g, gi) =>
  [...g.items].sort((a, b) => a.localeCompare(b)).map(name => {
    const aliases = name.split('/').flatMap(part => PROGRAMME_ALIASES[part] || []);
    const n = norm(name);
    return { name, group: g.group, gi, n, hay: `${n} ${aliases.map(norm).join(' ')}`, aliases: aliases.map(norm) };
  }),
);
const BY_NORM = new Map(INDEX.map(p => [p.n, p.name]));
const NAMES = new Set(INDEX.map(p => p.name));

// true for a programme on the list, or the "not listed" choice
export const isProgrammeChoice = name => NAMES.has(name) || name === NOT_LISTED;

function search(query) {
  const q = norm(query);
  if (!q) return null; // no query: show the full grouped list
  const tokens = q.split(' ');
  const wordStart = (hay, t) => hay.startsWith(t) || hay.includes(` ${t}`);
  return INDEX
    .filter(p => tokens.every(t => p.hay.includes(t)))
    .map(p => {
      let score = 2;
      if (p.n.startsWith(q) || p.aliases.includes(q)) score = 0;
      else if (tokens.every(t => wordStart(p.hay, t))) score = 1;
      return { ...p, score };
    })
    // best match first; among equals, the group order in the data file (bachelor's first, since
    // most members are undergrads), then the shortest name, so "Bachelor of Science" beats its conjoints
    .sort((a, b) => a.score - b.score || a.gi - b.gi || a.name.length - b.name.length || a.name.localeCompare(b.name));
}

function Highlight({ text, query }) {
  const tokens = norm(query).split(' ').filter(Boolean);
  if (!tokens.length) return text;
  const re = new RegExp(`(${tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

export default function ProgrammePicker({ id, value, onChange, invalid, describedBy }) {
  const uid = useId();
  const listId = `${uid}-list`;
  const optId = i => `${uid}-opt-${i}`;
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // keep the text in step when the value changes from outside (draft restored, form reset)
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setQuery(value || '');
  }, [value]);

  const results = useMemo(() => search(query), [query]);
  // the options, in the order they are shown; "not listed" always closes the list
  const options = useMemo(() => [...(results ?? INDEX).map(p => p.name), NOT_LISTED], [results]);

  useEffect(() => {
    if (!open || active < 0) return;
    const el = document.getElementById(optId(active));
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [active, open]); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(name) {
    onChange(name);
    setQuery(name);
    setOpen(false);
    setActive(-1);
  }

  function onInput(e) {
    const text = e.target.value;
    setQuery(text);
    setOpen(true);
    setActive(text.trim() ? 0 : -1);
    if (value) onChange(''); // typing again clears the earlier pick until a new one is chosen
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) { setOpen(true); setActive(0); return; }
      setActive(a => Math.min(a + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open) setActive(a => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && active >= 0) { e.preventDefault(); choose(options[active]); }
    } else if (e.key === 'Escape') {
      if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); setActive(-1); }
    } else if (e.key === 'Tab') {
      // while searching, Tab accepts the highlighted match (the best one, unless the arrows moved it)
      if (open && results && results.length && active >= 0 && !value) choose(options[active]);
      else setOpen(false);
    }
  }

  function onBlur() {
    setOpen(false);
    setActive(-1);
    // typed the full name exactly? count it as picked
    if (!value && query.trim()) {
      const exact = BY_NORM.get(norm(query));
      if (exact) choose(exact);
    }
  }

  const count = results ? results.length : INDEX.length;

  let shown = 0; // running option index while rendering grouped rows
  const row = (name, extra) => {
    const i = shown++;
    return (
      <li
        key={name}
        id={optId(i)}
        role="option"
        aria-selected={name === value}
        data-active={i === active || undefined}
        className={`pp-opt${name === NOT_LISTED ? ' pp-other' : ''}`}
        onMouseDown={e => e.preventDefault()}
        onClick={() => choose(name)}
        onMouseMove={() => { if (i !== active) setActive(i); }}
      >
        <span className="pp-name">{name === NOT_LISTED ? name : <Highlight text={name} query={query} />}</span>
        {extra}
      </li>
    );
  };

  return (
    <div className="pp" data-open={open || undefined}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optId(active) : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Start typing, e.g. commerce or BSc"
        value={query}
        onChange={onInput}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      />
      <span className="pp-chev" aria-hidden="true"><ChevronDownIcon size={20} /></span>

      {open && (
        <ul className="pp-list" id={listId} role="listbox" aria-label="University of Auckland programmes" ref={listRef}>
          {results
            ? results.length
              ? results.map(p => row(p.name, <span className="pp-group">{p.group}</span>))
              : <li className="pp-empty" role="presentation">No programme matches "{query.trim()}".</li>
            : UOA_PROGRAMMES.map(g => [
                <li key={`h-${g.group}`} className="pp-head" role="presentation">{g.group}</li>,
                ...INDEX.filter(p => p.group === g.group).map(p => row(p.name)),
              ])}
          {row(NOT_LISTED)}
        </ul>
      )}
      <div className="sr-only" aria-live="polite">
        {open && query.trim() ? `${count} ${count === 1 ? 'programme matches' : 'programmes match'}` : ''}
      </div>
    </div>
  );
}
