import Top from '@/components/Top';
import Genie from '@/components/Genie';
import { requirePageUser } from '@/lib/session';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Genie · Twiggy' };
export default async function Page() {
  await requirePageUser();
  return (<><Top active="app" /><main><Genie /></main></>);
}
