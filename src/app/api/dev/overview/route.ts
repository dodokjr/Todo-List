import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { snapshot } from '@/lib/devstats';
import { readViews } from '@/lib/views';
export const dynamic = 'force-dynamic';
async function _GET() {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const [snap, views] = await Promise.all([snapshot(), readViews().catch(() => null)]);
  return NextResponse.json({ ...snap, views });
}
export const GET = mon(_GET);
