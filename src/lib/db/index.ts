import type { Store } from '../types';
import { sheetsStore } from './sheets';
import { firestoreStore, fsRaw } from './firestore';
import { M, event, recordDb, type Driver } from '../monitor';
// Pilih database lewat .env: DB_DRIVER=firestore (bawaan) | sheets
// FAILOVER OTOMATIS: bila DB_DRIVER=firestore dan Google Sheets terkonfigurasi (GOOGLE_SHEET_ID, GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY),
// saat Firestore menolak karena kuota/limit (RESOURCE_EXHAUSTED), permintaan itu diulang ke Google Sheets dan semua permintaan berikutnya
// memakai Sheets. Setelah masa tunggu, Firestore dites lagi di latar belakang; bila sudah pulih, data yang ditulis ke Sheets disalin balik
// ke Firestore lalu Firestore aktif kembali. Matikan dengan DB_FALLBACK=off. Pantau & atur lewat tab "Sistem" di dashboard developer.
const sheetsReady = () => !!(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);
const canFailover = () => process.env.DB_DRIVER !== 'sheets' && process.env.DB_FALLBACK !== 'off' && sheetsReady();
const COOLDOWN = (Number(process.env.FAILOVER_COOLDOWN_MIN) || 10) * 60000;
export const isQuotaError = (e: any) => e?.code === 8 || e?.code === 'resource-exhausted' || /RESOURCE_EXHAUSTED|quota exceeded|exceeded.*quota/i.test(String(e?.message || e));
const kindOf = (n: string): 'r' | 'w' | 'd' => (/^(delete|remove)/.test(n) ? 'd' : /^(create|add|update|set)/.test(n) ? 'w' : 'r');

function failover(e: any) {
  M.fo.active = 'sheets'; M.fo.step = 0; M.fo.until = Date.now() + COOLDOWN; M.fo.lastError = String(e?.message || e).slice(0, 200);
  event('failover', `Firestore mencapai limit → beralih ke Google Sheets. Dites lagi dalam ${Math.round(COOLDOWN / 60000)} menit.`);
}
// Dites di latar belakang setelah masa tunggu. Tidak memblokir permintaan pengguna (mereka tetap dilayani Sheets).
async function tryRecover() {
  if (M.fo.recovering) return; M.fo.recovering = true;
  try {
    await fsRaw().collection('users').limit(1).get(); // tes bacaan murah
    if (M.fo.dirty) { const { sheetsToFirestore } = await import('../sync'); await sheetsToFirestore(); }
    M.fo.active = 'firestore'; M.fo.step = 0; M.fo.until = 0; event('recover', 'Firestore pulih → kembali memakai Firestore.');
  } catch (e: any) {
    M.fo.step = Math.min(M.fo.step + 1, 4); M.fo.until = Date.now() + COOLDOWN * 2 ** M.fo.step; // 20, 40, 80, 160 menit
    M.fo.lastError = String(e?.message || e).slice(0, 200); event('error', `Firestore belum pulih: ${M.fo.lastError}`);
  }
  M.fo.recovering = false;
}

const wrap = (name: string) => async (...args: any[]) => {
  const run = async (d: Driver, store: Store) => {
    const t = Date.now(); const k = kindOf(name);
    try { const r = await (store as any)[name](...args); recordDb(d, k, Array.isArray(r) ? Math.max(1, r.length) : 1, Date.now() - t, true); if (d === 'sheets' && k !== 'r' && canFailover()) M.fo.dirty = true; return r; }
    catch (e) { recordDb(d, k, 1, Date.now() - t, false); throw e; }
  };
  if (process.env.DB_DRIVER === 'sheets') return run('sheets', sheetsStore);
  if (!canFailover()) return run('firestore', firestoreStore);
  if (M.fo.mode === 'sheets') return run('sheets', sheetsStore);
  if (M.fo.mode === 'auto' && M.fo.active === 'sheets') {
    if (Date.now() >= M.fo.until) void tryRecover();
    return run('sheets', sheetsStore);
  }
  try { return await run('firestore', firestoreStore); }
  catch (e) {
    if (M.fo.mode !== 'auto' || !isQuotaError(e)) throw e;
    failover(e); return run('sheets', sheetsStore); // ulangi permintaan yang gagal ke Sheets
  }
};
// Alert & catatan pembaruan jarang berubah tetapi dibaca terus-menerus (tiap buka halaman + cek maintenance):
// simpan 30 detik di memori, dan buang begitu ditambah / dihapus.
const CACHE_MS = 30000;
const CACHED: Record<string, string> = { listAlerts: 'alerts', addAlert: 'alerts', deleteAlert: 'alerts', listUpdates: 'updates', addUpdate: 'updates', deleteUpdate: 'updates' };
const mem = new Map<string, { t: number; v: Promise<any> }>();
const cached = (name: string, key: string) => async (...args: any[]) => {
  if (!name.startsWith('list')) { try { return await wrap(name)(...args); } finally { mem.delete(key); } }
  let hit = mem.get(key);
  if (!hit || Date.now() - hit.t >= CACHE_MS) {
    const v = wrap(name)(); hit = { t: Date.now(), v }; mem.set(key, hit);
    v.catch(() => { if (mem.get(key)?.v === v) mem.delete(key); }); // jangan menyimpan kegagalan
  }
  return [...(await hit.v)];
};
export const db: Store = new Proxy({} as Store, { get: (_, n) => (typeof n !== 'string' || n === 'then' ? undefined : CACHED[n] ? cached(n, CACHED[n]) : wrap(n)) }); // 'then' diabaikan agar db tidak dianggap Promise
