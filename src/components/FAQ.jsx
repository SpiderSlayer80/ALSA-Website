// "The boring bits": the questions from FAQ in src/data/site.js. An answer shows when somebody opens its question, with
// the words that matter in bold.
import { Fragment } from 'react';
import { FAQ as QUESTIONS, SITE } from '../data/site';
import { useSheets } from '../context/SheetContext';
import { escapeRegExp } from '../utils/escapeRegExp';

// Cuts a text at every place `find` matches and swaps the match for whatever `draw` returns.
function swap(text, find, draw) {
  return text.split(new RegExp(`(${find})`)).map((part, i) => <Fragment key={i}>{i % 2 ? draw(part) : part}</Fragment>);
}

// Each sentence of a question keeps together on a phone.
function Question({ text }) {
  return text.match(/[^.?]+[.?]/g).map(sentence => <Fragment key={sentence}><b>{sentence.trim()}</b> </Fragment>);
}

function Answer({ text, bold, onAsk }) {
  const drawPart = part => {
    if (part === SITE.email) return <a className="pen" href={`mailto:${part}`}>{part}</a>;
    if (bold.includes(part)) return <b>{part}</b>;
    return <button className="pen" type="button" onClick={onAsk}>{part}</button>;
  };
  return <p>{swap(text, [...bold, SITE.email].map(escapeRegExp).concat('Send (?:us )?a message').join('|'), drawPart)}</p>;
}

export default function FAQ() {
  const { openAsk } = useSheets();
  return (
    <section className="asks" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">The boring bits</h2>
      <div className="bits">
        {QUESTIONS.map(question => (
          <details key={question.q}>
            <summary><span><Question text={question.q} /></span><i className="more" /></summary>
            <Answer text={question.a} bold={question.bold} onAsk={openAsk} />
          </details>
        ))}
      </div>
      <button className="btn navy" type="button" onClick={openAsk}>Ask us something else</button>
    </section>
  );
}
