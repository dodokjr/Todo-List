import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { forcedByEnv, getMaint, setMaint } from '@/lib/maintenance';
import { event } from '@/lib/monitor';
export const dynamic = 'force-dynamic';
// Hanya developer. GET: status. POST {on:boolean, message?:string, eta?:string}: nyalakan / matikan.
export async function GET() {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  return NextResponse.json({ ...(await getMaint(true)), forced: forcedByEnv() });
}
export async function POST(req: Request) {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  if (typeof b.on !== 'boolean') return NextResponse.json({ error: 'Field "on" (true/false) wajib' }, { status: 400 });
  try {
    const v = await setMaint(b.on, String(b.message || ''), String(b.eta || ''));
    event('mode', b.on ? 'Mode maintenance DIAKTIFKAN' : 'Mode maintenance dimatikan');
    return NextResponse.json({ ...v, forced: forcedByEnv() });
  } catch (e: any) { return NextResponse.json({ error: String(e?.message || 'Gagal').slice(0, 200) }, { status: 502 }); }
}
