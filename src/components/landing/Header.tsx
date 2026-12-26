import Link from 'next/link';

export default function Header() {
  return (
    <header>
    <a href="#top">Twiggy Genie</a>
    <nav aria-label="Main">
    <a href="#top">The order</a>
    <a href="#tools">Tools</a>
    <Link className="docs" href="/docs">Docs</Link>
    <Link className="login" href="/login">Log in</Link>
    <a className="btn" href="#developers">Plug in an agent</a>
    </nav>
    </header>
  );
}
