import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { M, event, snapshot } from '@/lib/monitor';
import { storageInfo } from '@/lib/sysinfo';
import { firestoreToSheets, lastSyncFromSheet, sheetsToFirestore } from '@/lib/sync';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
// Monitoring developer: trafik, API, operasi database, kuota, storage, dan kontrol failover. (Sengaja tidak dibungkus mon() agar polling dashboard tidak mengisi statistik trafik.)
const cfg = () => ({
  sheetsReady: !!(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY),
  driver: process.env.DB_DRIVER === 'sheets' ? 'sheets' : 'firestore', failoverOn: process.env.DB_DRIVER !== 'sheets' && process.env.DB_FALLBACK !== 'off',
  cooldownMin: Number(process.env.FAILOVER_COOLDOWN_MIN) || 10,
});
export async function GET(req: Request) {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const q = new URL(req.url).searchParams;
  if (q.get('storage')) return NextResponse.json(await storageInfo(q.get('storage') === 'refresh'));
  const s = snapshot();
  if (!s.failover.lastSync && cfg().sheetsReady) s.failover.lastSync = await lastSyncFromSheet(); // jejak sinkronisasi terakhir tersimpan di tab sync_log
  return NextResponse.json({ ...s, config: cfg(), now: Date.now() });
}
export async function POST(req: Request) {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const b = await req.json().catch(() => ({})); const err = (m: string, st = 400) => NextResponse.json({ error: m }, { status: st });
  if (!cfg().sheetsReady || !cfg().failoverOn) return err('Failover tidak aktif: pastikan DB_DRIVER bukan "sheets", DB_FALLBACK bukan "off", dan GOOGLE_SHEET_ID / GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY terisi.');
  try {
    if (b.action === 'mode') {
      const m = b.mode as 'auto' | 'firestore' | 'sheets'; if (!['auto', 'firestore', 'sheets'].includes(m)) return err('Mode tidak dikenal');
      if (m === 'firestore' && M.fo.active === 'sheets' && M.fo.dirty) await sheetsToFirestore(); // jangan buang data yang ditulis saat Sheets aktif
      M.fo.mode = m;
      if (m === 'sheets') { M.fo.active = 'sheets'; M.fo.until = Number.MAX_SAFE_INTEGER; }
      else if (m === 'firestore') { M.fo.active = 'firestore'; M.fo.until = 0; }
      else if (M.fo.active === 'sheets') M.fo.until = 0; // mode otomatis: tes pemulihan pada permintaan berikutnya
      event('mode', `Mode diubah ke ${m === 'auto' ? 'otomatis' : m === 'sheets' ? 'paksa Sheets' : 'paksa Firestore'}`);
      return NextResponse.json({ ok: 1 });
    }
    if (b.action === 'sync-to-sheets') return NextResponse.json({ ok: 1, counts: await firestoreToSheets() });
    if (b.action === 'sync-to-firestore') return NextResponse.json({ ok: 1, counts: await sheetsToFirestore() });
    return err('Aksi tidak dikenal');
  } catch (e: any) { return err(String(e?.message || 'Gagal').slice(0, 200), 502); }
}
