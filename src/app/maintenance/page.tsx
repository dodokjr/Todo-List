import { redirect } from 'next/navigation';
import { getMaint } from '@/lib/maintenance';
import MaintenanceView from '@/components/MaintenanceView';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sedang pemeliharaan · TodoFlow', robots: { index: false, follow: false } };

export default async function Page() {
  const m = await getMaint(true);
  if (!m.on) redirect('/'); // dibuka langsung saat maintenance sudah mati
  return <MaintenanceView message={m.message} eta={m.eta} />;
}
