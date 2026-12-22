import Link from 'next/link';
import LogoutButton from './LogoutButton';

export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="10" fill="#F25C2A" />
    <path d="M9 23.5c4-1 9-6 12-14" stroke="#FFFFFF" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <path d="M15 16.5c-3-1-5-4-5-7 3 0 6 2 6 6zM19 11.5c1-3 4-5 7-5 0 3-2 6-6 6z" fill="#FFFFFF" />
  </svg>
);

export default function Top({
  active,
  signedIn = true,
  right,
}: {
  active?: 'app' | 'orders' | 'profile';
  signedIn?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <header className="top">
      <Link href={signedIn ? '/app' : '/'} className="logo">
        <Logo />
        <span>twiggy</span>
        <span className="logo-tag">genie</span>
      </Link>
      {signedIn && (
        <nav aria-label="Main">
          <Link href="/app" aria-current={active === 'app' ? 'page' : undefined}>
            Genie
          </Link>
          <Link href="/orders" aria-current={active === 'orders' ? 'page' : undefined}>
            Orders
          </Link>
          <Link href="/profile" aria-current={active === 'profile' ? 'page' : undefined}>
            Profile
          </Link>
        </nav>
      )}
      <span className="sp" />
      {right}
      {signedIn ? <LogoutButton /> : null}
    </header>
  );
}
