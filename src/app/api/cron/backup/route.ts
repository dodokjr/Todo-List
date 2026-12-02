import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { backupAll, backupEnabled } from '@/lib/backup';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
// Backup otomatis seluruh data ke Google Spreadsheet (jadwalkan tiap hari dengan header Authorization: Bearer CRON_SECRET).
async function _GET(req: Request) {
  const sec = process.env.CRON_SECRET;
  if (!sec || req.headers.get('authorization') !== `Bearer ${sec}`) return NextResponse.json({ error: 'Dilarang' }, { status: 401 });
  if (!backupEnabled()) return NextResponse.json({ error: 'GOOGLE_BACKUP_SHEET_ID belum diatur' }, { status: 503 });
  try { return NextResponse.json({ ok: 1, ...(await backupAll()) }); }
  catch (e: any) { return NextResponse.json({ error: String(e?.message || 'Backup gagal').slice(0, 200) }, { status: 502 }); }
}
export const GET = mon(_GET);
