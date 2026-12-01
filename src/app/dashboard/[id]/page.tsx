import { notFound } from 'next/navigation';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import Board from '@/components/Board';
export const dynamic = 'force-dynamic';
export default async function Page({ params, searchParams }: { params: { id: string }; searchParams: { view?: string; find?: string } }) {
  const uid = (await getUid())!; const role = await db.memberRole(params.id, uid);
  if (!role) notFound();
  const ws = (await db.listWorkspaces(uid)).find((w) => w.id === params.id)!;
  return <Board key={ws.id} me={uid} isAdmin={role === 'admin'} view={searchParams.view} find={searchParams.find} ws={{ id: ws.id, name: ws.name, type: ws.type, code: ws.code, visibility: ws.visibility || 'private', description: ws.description || '' }} init={await db.listTasks(ws.id)} />;
}
