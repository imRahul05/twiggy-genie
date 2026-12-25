import Link from 'next/link';
import '@/app/(app)/app.css';
import { Icon } from './genie/icons';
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

export type Tab = 'app' | 'orders' | 'profile';
const LINKS: [Tab, string, React.ReactNode][] = [['app', 'Genie', Icon.chat], ['orders', 'Orders', Icon.orders], ['profile', 'Profile', Icon.user]];

export function NavLinks({ active }: { active: Tab }) {
  return LINKS.map(([id, label, icon]) => (
    <Link key={id} href={`/${id}`} aria-current={active === id ? 'page' : undefined}>
      {icon}
      <span>{label}</span>
    </Link>
  ));
}

/** Bottom tabs on phones, within thumb reach. Hidden on wider screens. */
export const TabBar = ({ active }: { active: Tab }) => <nav className="tabbar" aria-label="Main"><NavLinks active={active} /></nav>;

export default function Top({ active }: { active: Tab }) {
  return (
    <>
      <header className="topbar">
        <Link href="/app" className="brand"><Logo /><span>Twiggy</span></Link>
        <nav aria-label="Main"><NavLinks active={active} /></nav>
        <LogoutButton />
      </header>
      <TabBar active={active} />
    </>
  );
}
