import { NextResponse } from 'next/server';
import { mon, M } from '@/lib/monitor';
import { firestoreToSheets } from '@/lib/sync';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
// Salin data Firestore → tab database Google Sheets (cadangan siaga untuk failover). Jadwalkan harian dengan header Authorization: Bearer CRON_SECRET.
// Memakai bacaan Firestore sebanyak jumlah dokumen, jadi pilih jam sepi. Dilewati bila Sheets sedang menjadi database aktif.
async function _GET(req: Request) {
  const sec = process.env.CRON_SECRET;
  if (!sec || req.headers.get('authorization') !== `Bearer ${sec}`) return NextResponse.json({ error: 'Dilarang' }, { status: 401 });
  if (process.env.DB_DRIVER === 'sheets' || !process.env.GOOGLE_SHEET_ID) return NextResponse.json({ ok: 1, skipped: 'Sheets tidak dikonfigurasi sebagai cadangan' });
  if (M.fo.active === 'sheets') return NextResponse.json({ ok: 1, skipped: 'Sheets sedang aktif' });
  try { return NextResponse.json({ ok: 1, counts: await firestoreToSheets() }); }
  catch (e: any) { return NextResponse.json({ error: String(e?.message || 'Sinkron gagal').slice(0, 200) }, { status: 502 }); }
}
export const GET = mon(_GET);
