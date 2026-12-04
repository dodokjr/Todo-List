// Menerima laporan error dari browser pengguna yang sudah masuk
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { limited } from '@/lib/limit';
import { addLog } from '@/lib/logs';

export async function POST(req: Request) {
  const u = await getUid();
  if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  if (limited(`clienterr:${u}`, 20, 600000)) return NextResponse.json({ ok: 0 }, { status: 429 });
  const b = (await req.json().catch(() => null)) || {};
  const message = String(b.message || '').slice(0, 300);
  if (message) addLog('error', 'browser', message, `${String(b.path || '').slice(0, 200)}\n${String(b.stack || '').slice(0, 1500)}`);
  return NextResponse.json({ ok: 1 });
}
