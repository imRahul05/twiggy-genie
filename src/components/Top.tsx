import Link from 'next/link';
import LogoutButton from './LogoutButton';

export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path
      d="M16 4l2.4 8.2L26.5 14.5l-8.1 2.3L16 25l-2.4-8.2L5.5 14.5l8.1-2.3L16 4z"
      fill="none"
      stroke="#F25C2A"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M24.5 5.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"
      fill="#F25C2A"
    />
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
        <span className="logo-wordmark">Twiggy</span>
        <span className="logo-tag">Genie</span>
      </Link>
      {signedIn && (
        <nav aria-label="Main">
          <Link href="/app" aria-current={active === 'app' ? 'page' : undefined}>
            Genie Chat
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
