'use client';
import { useEffect, useRef, useState } from 'react';
import type { Heading } from '@/lib/docs';

async function copyText(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

/** Copies the page as Markdown, or hands it to an assistant. Also makes the Copy buttons on the code boxes work. */
export function CopyForLlm({ markdown, mdPath, mdUrl }: { markdown: string; mdPath: string; mdUrl: string }) {
  const [label, setLabel] = useState('Copy page');
  const menu = useRef<HTMLDetailsElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const click = async (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (menu.current?.open && !menu.current.contains(t)) menu.current.open = false;
      const b = t.closest<HTMLButtonElement>('button[data-copy]');
      if (!b) return;
      b.textContent = (await copyText(b.closest('.codebox')?.querySelector('code')?.textContent ?? '')) ? 'Copied' : 'Select and copy';
      setTimeout(() => { b.textContent = 'Copy'; }, 1800);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && menu.current?.open) { menu.current.open = false; menu.current.querySelector('summary')?.focus(); } };
    document.addEventListener('click', click); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('click', click); document.removeEventListener('keydown', key); clearTimeout(timer.current); };
  }, []);
  const ask = encodeURIComponent(`Read ${mdUrl} and help me use Twiggy. The list of all pages is at ${new URL('/llms.txt', mdUrl)}.`);
  return (
    <div className="llm">
      <button type="button" onClick={async () => { setLabel((await copyText(markdown)) ? 'Copied' : "Couldn't copy"); clearTimeout(timer.current); timer.current = setTimeout(() => setLabel('Copy page'), 1800); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>
        <span aria-live="polite">{label}</span>
      </button>
      <details ref={menu}>
        <summary aria-label="More ways to use this page with an assistant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg></summary>
        <div>
          <a href={mdPath}><b>View as Markdown</b><span>Plain text, for any assistant</span></a>
          <a href={`https://claude.ai/new?q=${ask}`} target="_blank" rel="noreferrer"><b>Ask Claude</b><span>Opens a chat about this page</span></a>
          <a href={`https://chatgpt.com/?q=${ask}`} target="_blank" rel="noreferrer"><b>Ask ChatGPT</b><span>Opens a chat about this page</span></a>
          <a href="/llms-full.txt"><b>All pages in one file</b><span>llms-full.txt</span></a>
        </div>
      </details>
    </div>
  );
}

/** The headings of the page, with the one being read marked. */
export function OnThisPage({ headings }: { headings: Heading[] }) {
  const [active, setActive] = useState<string | undefined>(headings[0]?.id);
  useEffect(() => {
    const read = () => {
      const passed = headings.filter((h) => (document.getElementById(h.id)?.getBoundingClientRect().top ?? Infinity) < 130);
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && window.scrollY > 0;
      setActive((bottom ? headings.at(-1) : passed.at(-1) ?? headings[0])?.id);
    };
    read(); window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, [headings]);
  if (headings.length < 2) return <aside />;
  return (
    <aside className="toc"><nav aria-label="On this page"><p>On this page</p>
      <ul>{headings.map((h) => <li key={h.id} className={h.depth === 3 ? 'sub' : ''}><a href={`#${h.id}`} aria-current={h.id === active ? 'true' : undefined}>{h.text}</a></li>)}</ul>
    </nav></aside>
  );
}
