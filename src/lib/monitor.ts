// Monitoring ringan di memori server: trafik/API, operasi database, kuota Firestore (perkiraan), dan status failover.
// Catatan: data hidup di memori tiap instance server. Bila dijalankan serverless / banyak instance, angka mewakili instance yang sedang melayani dashboard
// dan akan reset saat server restart. Cocok untuk memantau tren; bukan pengganti billing/usage resmi Google Cloud.
import { addLog } from './logs';

const g = globalThis as any;
export type Driver = 'firestore' | 'sheets';
type Kind = 'r' | 'w' | 'd';
type Bucket = { req: number; err: number; ms: number };
type RouteStat = { n: number; err: number; ms: number; max: number; last: number; lastAt: number; lat: number[] };
type DbStat = { r: number; w: number; d: number; n: number; err: number; ms: number; day: string };
export type FailEvent = { at: number; type: 'failover' | 'recover' | 'error' | 'mode' | 'sync'; text: string };
type Mon = {
  since: number; buckets: Map<number, Bucket>; routes: Map<string, RouteStat>; lat: number[]; total: number; errors: number;
  db: Record<Driver, DbStat>;
  fo: { mode: 'auto' | 'firestore' | 'sheets'; active: Driver; until: number; step: number; recovering: boolean; dirty: boolean; lastError: string; events: FailEvent[]; lastSync: string };
};
const pacificDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // kuota harian Firestore reset tengah malam waktu Pasifik
const blank = (): DbStat => ({ r: 0, w: 0, d: 0, n: 0, err: 0, ms: 0, day: pacificDay() });
export const M: Mon = g.__mon || (g.__mon = {
  since: Date.now(), buckets: new Map(), routes: new Map(), lat: [], total: 0, errors: 0,
  db: { firestore: blank(), sheets: blank() },
  fo: { mode: 'auto', active: 'firestore', until: 0, step: 0, recovering: false, dirty: false, lastError: '', events: [], lastSync: '' },
} as Mon);

// Batas memori: tiap penampung berukuran tetap. Latensi memakai ring buffer (menimpa slot lama berdasarkan hitungan n),
// jadi tidak ada a.shift() yang menggeser seluruh array di setiap permintaan.
const MINUTES = 70; const LAT = 500; const ROUTE_LAT = 32; const MAX_ROUTES = 120;
const ring = (a: number[], v: number, max: number, n: number) => { if (a.length < max) a.push(v); else a[n % max] = v; };
// Ganti segmen yang mirip ID (nanoid 21 karakter, angka) menjadi :id agar rute dikelompokkan
export const routeKey = (path: string) => path.split('/').map((s) => (/^\d+$/.test(s) || (s.length >= 16 && /^[\w-]+$/.test(s)) ? ':id' : s)).join('/');

export function recordReq(path: string, method: string, status: number, ms: number) {
  const m = Math.floor(Date.now() / 60000); let b = M.buckets.get(m);
  if (!b) { b = { req: 0, err: 0, ms: 0 }; M.buckets.set(m, b); for (const k of M.buckets.keys()) if (k < m - MINUTES) M.buckets.delete(k); } // bersih-bersih hanya saat menit baru
  b.req++; b.ms += ms; if (status >= 500) b.err++;
  M.total++; if (status >= 500) M.errors++; ring(M.lat, ms, LAT, M.total);
  const key = `${method} ${routeKey(path)}`;
  if (!M.routes.has(key) && M.routes.size >= MAX_ROUTES) { // penuh: buang rute paling sepi supaya rute baru tetap terpantau
    let lo = '', min = Infinity; for (const [k, v] of M.routes) if (v.n < min) { min = v.n; lo = k; } M.routes.delete(lo);
  }
  const r = M.routes.get(key) || { n: 0, err: 0, ms: 0, max: 0, last: 0, lastAt: 0, lat: [] };
  r.n++; r.ms += ms; r.max = Math.max(r.max, ms); r.last = status; r.lastAt = Date.now(); if (status >= 500) r.err++; ring(r.lat, ms, ROUTE_LAT, r.n); M.routes.set(key, r);
}
export function event(type: FailEvent['type'], text: string) { M.fo.events.unshift({ at: Date.now(), type, text }); M.fo.events.length = Math.min(M.fo.events.length, 50); }
export function recordDb(d: Driver, kind: Kind, n: number, ms: number, ok: boolean) {
  const s = M.db[d]; const day = pacificDay(); if (s.day !== day) Object.assign(s, blank());
  s.n++; s.ms += ms; if (!ok) s.err++; else s[kind] += n;
}
const pct = (a: number[], p: number) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };

export function snapshot() {
  const now = Math.floor(Date.now() / 60000); const mins = [];
  for (let i = 59; i >= 0; i--) { const b = M.buckets.get(now - i); mins.push({ t: (now - i) * 60000, req: b?.req || 0, err: b?.err || 0, avg: b?.req ? Math.round(b.ms / b.req) : 0 }); }
  const req60 = mins.reduce((a, b) => a + b.req, 0); const err60 = mins.reduce((a, b) => a + b.err, 0);
  const routes = [...M.routes.entries()].map(([k, r]) => ({ route: k, n: r.n, err: r.err, avg: Math.round(r.ms / r.n), p95: Math.round(pct(r.lat, 95)), max: Math.round(r.max), last: r.last, lastAt: r.lastAt })).sort((a, b) => b.n - a.n).slice(0, 60);
  const day = pacificDay();
  const db = Object.fromEntries((['firestore', 'sheets'] as Driver[]).map((d) => { const s = M.db[d]; const cur = s.day === day ? s : blank(); return [d, { reads: cur.r, writes: cur.w, deletes: cur.d, ops: cur.n, errors: cur.err, avg: cur.n ? Math.round(cur.ms / cur.n) : 0 }]; }));
  return {
    uptimeSec: Math.round((Date.now() - M.since) / 1000), total: M.total, errors: M.errors, req60, err60, p50: Math.round(pct(M.lat, 50)), p95: Math.round(pct(M.lat, 95)), p99: Math.round(pct(M.lat, 99)),
    minutes: mins, routes, db,
    quota: { reads: Number(process.env.FIRESTORE_READ_QUOTA) || 50000, writes: Number(process.env.FIRESTORE_WRITE_QUOTA) || 20000, deletes: Number(process.env.FIRESTORE_DELETE_QUOTA) || 20000 },
    failover: { mode: M.fo.mode, active: M.fo.active, until: M.fo.until, recovering: M.fo.recovering, dirty: M.fo.dirty, lastError: M.fo.lastError, events: M.fo.events, lastSync: M.fo.lastSync },
  };
}

// Pembungkus handler route API: mencatat metode, rute, status, dan lama proses. Kesalahan tetap dilempar ulang apa adanya.
export function mon<F extends (...a: any[]) => any>(fn: F): F {
  return (async (...a: any[]) => {
    const t = Date.now(); let st = 500; let path = 'unknown'; let method = 'GET';
    try { const u = new URL(a[0]?.url); path = u.pathname; method = a[0]?.method || 'GET'; } catch {}
    const where = () => `${method} ${routeKey(path)}`;
    try {
      const r = await fn(...a); st = r?.status ?? 200;
      if (st >= 500) addLog('error', where(), `Respons ${st}`);
      else if (st === 429) addLog('warning', where(), 'Batas percobaan tercapai (429)');
      return r;
    } catch (e: any) {
      addLog('error', where(), String(e?.message || e), String(e?.stack || ''));
      throw e;
    } finally {
      const ms = Date.now() - t;
      if (ms > 5000) addLog('warning', where(), 'Permintaan lambat (lebih dari 5 detik)', `Terakhir ${ms} ms`);
      recordReq(path, method, st, ms);
    }
  }) as unknown as F;
}
