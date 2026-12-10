import { notFound } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import Board from '@/components/Board';
import { parseSettings } from '@/lib/wsettings';
export const dynamic = 'force-dynamic';
export default async function Page({ params, searchParams }: { params: { id: string }; searchParams: { view?: string; find?: string } }) {
  const uid = (await getUid())!; const role = await db.memberRole(params.id, uid);
  if (!role) notFound();
  const ws = await db.workspaceById(params.id); // satu bacaan, tidak perlu memuat semua folder
  if (!ws) notFound();
  return <Board key={ws.id} me={uid} isAdmin={role === 'admin'} view={searchParams.view} find={searchParams.find} ws={{ id: ws.id, name: ws.name, type: ws.type, code: ws.code, visibility: ws.visibility || 'private', description: ws.description || '' }} settings={parseSettings(ws.settings)} init={await db.listTasks(ws.id)} />;
}
