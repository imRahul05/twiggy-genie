'use client';
import { useRef, useState, type KeyboardEvent } from 'react';

const TABS = [
    ['Run it', 'npm install\nnpm run dev\n# http://localhost:3000\n# Embedded Postgres (PGlite) is created and seeded in .data/', 'Add GEMINI_API_KEY for Gemini, or LLM_BASE_URL, LLM_API_KEY and LLM_MODEL for NVIDIA NIM or Groq. DATABASE_URL switches to Neon.'],
    ['Get a token', "curl -X POST http://localhost:3000/api/eval/token \\\n  -H 'content-type: application/json' \\\n  -d '{\"diet\":\"veg\",\"allergens\":[\"peanut\"],\"city\":\"Bengaluru\",\"budget\":500}'\n\n# -> { \"token\": \"tg_k_…\", \"user_id\": \"u_…\", \"profile\": {…},\n#      \"mcp_url\": \"http://localhost:3000/mcp\" }", 'Each call makes a fresh user. Diet is veg, jain, eggetarian or nonveg.'],
    ['Claude Desktop', '{\n  "mcpServers": {\n    "twiggy": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "https://<your-app>/mcp",\n               "--header", "Authorization: Bearer <token>"]\n    }\n  }\n}', 'Claude Desktop reaches remote servers through the mcp-remote bridge.'],
    ['Cursor', '{\n  "mcpServers": {\n    "twiggy": {\n      "url": "https://<your-app>/mcp",\n      "headers": { "Authorization": "Bearer <token>" }\n    }\n  }\n}', 'Cursor connects to Streamable HTTP directly.'],
    ['Inspector', 'npx @modelcontextprotocol/inspector\n# Transport: Streamable HTTP\n# URL:       http://localhost:3000/mcp\n# Header:    Authorization: Bearer <token>', 'npx tsx scripts/mcp-smoke.ts http://localhost:3000 runs a real client through the whole flow, with 14 checks.']] as const;

export default function Quickstart() {
  const [tab, setTab] = useState(0);
  const [copyLabel, setCopyLabel] = useState('Copy');
  const list = useRef<HTMLDivElement>(null);
  const [, code, note] = TABS[tab];

  const show = (i: number) => { setTab(i); setCopyLabel('Copy'); };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = (tab + step + TABS.length) % TABS.length;
    show(next);
    (list.current?.children[next] as HTMLElement | undefined)?.focus();
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopyLabel('Copied'); } catch { setCopyLabel('Select and copy'); }
  };

  return (
    <section id="quickstart"><h2>Start in a minute</h2><p><span>You need no keys. Without a model key, Genie runs its offline planner on the same tools and rules.</span></p>
      <div className="tabs" role="tablist" aria-label="Quickstart" ref={list} onKeyDown={onKeyDown}>
        {TABS.map(([label], i) => (
          <button key={label} type="button" role="tab" id={`qs-tab-${i}`} aria-controls="qs-panel" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} onClick={() => show(i)}>{label}</button>
        ))}
      </div>
      <div className="code" role="tabpanel" id="qs-panel" aria-labelledby={`qs-tab-${tab}`}>
        <pre tabIndex={0}>{code}</pre>
        <div className="bar"><p>{note}</p><button type="button" onClick={copy}>{copyLabel}</button></div>
      </div>
    </section>
  );
}
