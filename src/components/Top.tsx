import Link from 'next/link';
import '@/app/(app)/app.css';
import { Icon } from './genie/icons';
import { Logo } from './Logo';
import LogoutButton from './LogoutButton';

export { Logo };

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
