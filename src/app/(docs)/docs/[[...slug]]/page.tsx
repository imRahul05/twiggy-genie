import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CopyForLlm, OnThisPage } from '@/components/docs/DocsTools';
import FillKey from '@/components/docs/FillKey';
import TryIt from '@/components/docs/TryIt';
import { Logo } from '@/components/Logo';
import { findDoc, loadDocs, pageMarkdown, renderDoc, sectionsOf, SITE, type DocPage } from '@/lib/docs';

export const dynamicParams = false;
type Props = { params: Promise<{ slug?: string[] }> };
export async function generateStaticParams() { return (await loadDocs()).map((p) => ({ slug: p.href === '/docs' ? [] : [p.slug] })); }
async function pageFor({ params }: Props) {
  const { slug } = await params; const pages = await loadDocs();
  const page = slug && slug.length > 1 ? undefined : findDoc(pages, slug?.[0]);
  if (!page) notFound();
  return { page, pages };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page } = await pageFor(props);
  return { title: `${page.title} · Twiggy Docs`, description: page.description, alternates: { canonical: page.href, types: { 'text/markdown': `/docs/${page.slug}.md` } } };
}

function Menu({ pages, active }: { pages: DocPage[]; active: string }) {
  return (
    <>
      {sectionsOf(pages).map((s) => (
        <div key={s.name} className="group">
          <p>{s.name}</p>
          <ul>{s.pages.map((p) => <li key={p.slug}><Link href={p.href} aria-current={p.slug === active ? 'page' : undefined}>{p.title}</Link></li>)}</ul>
        </div>
      ))}
      <div className="group">
        <p>For machines</p>
        <ul><li><a href="/llms.txt">llms.txt</a></li><li><a href="/openapi.json">OpenAPI</a></li></ul>
      </div>
    </>
  );
}

export default async function Page(props: Props) {
  const { page, pages } = await pageFor(props);
  const { html, headings } = renderDoc(page.body);
  const at = pages.indexOf(page); const [prev, next] = [pages[at - 1], pages[at + 1]];
  return (
    <>
      <a className="skip" href="#article">Skip to the text</a>
      <header className="docs-top">
        <div className="marks"><Link href="/" className="brand"><Logo /><span>Twiggy</span></Link><Link href="/docs" className="docs-word">Docs</Link></div>
        <a className="open" href="/app">Open Genie</a>
      </header>
      {/* The key closes the phone menu again after moving to another page. */}
      <details className="docs-menu" key={page.slug}><summary>Menu<span>{page.title}</span></summary><nav aria-label="Docs, phone"><Menu pages={pages} active={page.slug} /></nav></details>
      <div className="docs-grid">
        <nav className="docs-side" aria-label="Docs"><Menu pages={pages} active={page.slug} /></nav>
        <main id="article">
          <h1>{page.title}</h1>
          <p className="lead">{page.description}</p>
          <CopyForLlm markdown={pageMarkdown(page)} mdPath={`/docs/${page.slug}.md`} mdUrl={`${SITE}/docs/${page.slug}.md`} />
          {page.slug === 'try' && <TryIt />}
          {page.slug === 'connect' && <FillKey />}
          <article dangerouslySetInnerHTML={{ __html: html }} />
          <nav className="turn" aria-label="More pages">
            {prev ? <Link href={prev.href}><span>Previous</span>{prev.title}</Link> : <i />}
            {next ? <Link href={next.href} className="next"><span>Next</span>{next.title}</Link> : <i />}
          </nav>
        </main>
        <OnThisPage key={page.slug} headings={headings} />
      </div>
    </>
  );
}
