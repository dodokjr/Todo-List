import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { snapshot } from '@/lib/devstats';
export const dynamic = 'force-dynamic';
export async function GET() {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  return NextResponse.json(await snapshot());
}
