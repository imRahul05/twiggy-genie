import { Fragment } from 'react';

const inline = (s: string) =>
  s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part.replace(/\*\*|`/g, '')}</Fragment>,
  );

/** Genie's words. Handles the bold text and lists a model may write even when asked for plain text. */
export default function RichText({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^#+\s*/, '');
    if (!line) { blocks.push({ list: false, lines: [] }); continue; }
    const item = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    const last = blocks.at(-1);
    if (last && last.lines.length && last.list === !!item) last.lines.push(item?.[1] ?? line);
    else blocks.push({ list: !!item, lines: [item?.[1] ?? line] });
  }
  return blocks.filter((b) => b.lines.length).map((b, i) =>
    b.list ? <ul key={i}>{b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ul>
      : <p key={i}>{b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>,
  );
}
