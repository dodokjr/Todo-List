import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import DashboardHome from '@/components/DashboardHome';
import { outgoingFor } from '@/lib/requests';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Beranda · TodoFlow' };

// ====== SESUAIKAN: sumber jumlah anggota ======
// Membaca `memberCount` (angka) atau `members` (array) bila ada di data workspace.
// Kalau di lib/db jumlah anggota diambil lewat method terpisah, panggil di sini.
const memberCount = (w: object): number | undefined => {
  const r = w as { memberCount?: unknown; members?: unknown };
  if (typeof r.memberCount === 'number') return r.memberCount;
  if (Array.isArray(r.members)) return r.members.length;
  return undefined;
};

export default async function Dash() {
  const uid = await getUid();
  if (!uid) redirect('/login');

  const [user, list, requests] = await Promise.all([db.userById(uid), db.listWorkspaces(uid), outgoingFor(uid)]);
  if (!user) redirect('/login');

  return <DashboardHome name={user.name} requests={requests} folders={list.map((w) => ({ id: w.id, name: w.name, type: w.type, code: (w as { code?: string }).code, members: memberCount(w), visibility: (w as { visibility?: string }).visibility || 'private', description: (w as { description?: string }).description || '' }))} />;
}