// ProgrammePicker — "What are you studying?" for University of Auckland students.
// A searchable list (WAI-ARIA combobox) of every UoA programme in src/data/uoaProgrammes.js.
// Typing filters the list as you go and highlights the match; short forms like "bcom" or "llb"
// work; arrow keys move, Enter picks, Escape closes. "My programme isn't listed" is always last,
// so nobody gets stuck. Motion: the list opens with a short ease-out from its top edge; moving
// through it with the keyboard is instant (it happens dozens of times a session).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { UOA_PROGRAMMES, NOT_LISTED } from '../data/uoaProgrammes';
import { norm, PROGRAMME_INDEX, searchProgrammes, exactProgramme } from '../utils/programmeSearch';
import { escapeRegExp } from '../utils/escapeRegExp';
import { ChevronDownIcon } from './icons';

// the whole list, group by group, for when nothing has been typed
const GROUPS = UOA_PROGRAMMES.map(({ group }) => ({ group, items: PROGRAMME_INDEX.filter(p => p.group === group) }));

// Finds the typed words in a name, or null when nothing has been typed.
function matcher(query) {
  const words = norm(query);
  return words && new RegExp(`(${words.split(' ').map(escapeRegExp).join('|')})`, 'gi');
}

function Highlight({ text, find }) {
  if (!find) return text;
  return text.split(find).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

export default function ProgrammePicker({ id, value, onChange, invalid, describedBy }) {
  const uid = useId();
  const listId = `${uid}-list`;
  const optId = i => `${uid}-opt-${i}`;
  const inputRef = useRef(null);
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // keep the text in step when the value changes from outside (draft restored, form reset)
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setQuery(value || '');
  }, [value]);

  const results = useMemo(() => searchProgrammes(query), [query]);
  const find = useMemo(() => matcher(query), [query]);
  // the options, in the order they are shown; "not listed" always closes the list
  const options = useMemo(() => [...(results ?? PROGRAMME_INDEX).map(p => p.name), NOT_LISTED], [results]);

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

  // On a phone the keyboard takes the lower half of the screen, so the field goes to the top and the list gets the rest.
  const onFocus = event => {
    setOpen(true);
    if (matchMedia('(pointer: coarse)').matches) event.target.closest('.field')?.scrollIntoView({ block: 'start' });
  };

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
      const exact = exactProgramme(query);
      if (exact) choose(exact);
    }
  }

  const count = results ? results.length : PROGRAMME_INDEX.length;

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
        <span>{name === NOT_LISTED ? name : <Highlight text={name} find={find} />}</span>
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
        onFocus={onFocus}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      />
      <span className="pp-chev" aria-hidden="true"><ChevronDownIcon size={20} /></span>

      {open && (
        <ul className="pp-list" id={listId} role="listbox" aria-label="University of Auckland programmes">
          {results
            ? results.length
              ? results.map(p => row(p.name, <span className="pp-group">{p.group}</span>))
              : <li className="pp-empty" role="presentation">No programme matches “{query.trim()}”. Try a shorter word.</li>
            : GROUPS.map(({ group, items }) => [
                <li key={`h-${group}`} className="pp-head" role="presentation">{group}</li>,
                ...items.map(p => row(p.name)),
              ])}
          {row(NOT_LISTED)}
        </ul>
      )}
      <div className="vh" aria-live="polite">
        {open && query.trim() ? `${count} ${count === 1 ? 'programme matches' : 'programmes match'}` : ''}
      </div>
    </div>
  );
}
