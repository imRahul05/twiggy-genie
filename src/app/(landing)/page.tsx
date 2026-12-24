import DeveloperGuide from '@/components/landing/DeveloperGuide';
import Footer from '@/components/landing/Footer';
import Header from '@/components/landing/Header';
import LandingShell from '@/components/landing/LandingShell';
import Story from '@/components/landing/Story';

export default function Page() {
  return (
    <LandingShell>
      <Header />
      <Story />
      <DeveloperGuide />
      <Footer />
    </LandingShell>
  );
}
