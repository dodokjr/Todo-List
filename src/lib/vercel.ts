// Data dari API Vercel untuk dashboard developer: daftar deployment, log runtime, dan perkiraan trafik.
// Env: VERCEL_TOKEN (wajib), VERCEL_PROJECT_ID (wajib; otomatis ada di Vercel bila System Environment Variables aktif),
// VERCEL_TEAM_ID (hanya bila project milik team). Di server Vercel, VERCEL_DEPLOYMENT_ID dipakai sebagai deployment yang dibaca lognya.
import { redact } from './logs';

const API = 'https://api.vercel.com';
const g = globalThis as any;
const TTL = 30000;       // cache 30 detik supaya polling dashboard tidak membebani API
const STREAM_MS = 5000;  // runtime-logs berupa stream: dibaca beberapa detik lalu diputus
const MAX_ROWS = 4000;

export type Dep = {
  id: string; name: string; url: string; state: string; target: string; created: number; ready: number; building: number;
  commit: string; ref: string; sha: string; error: string; inspector: string; current: boolean;
};
export type Traffic = {
  deploymentId: string; sampleFrom: number; sampleTo: number; rows: number; requests: number;
  status: { s2: number; s3: number; s4: number; s5: number };
  minutes: { t: number; req: number; err: number }[];
  routes: { route: string; n: number; err: number }[];
  errors: { at: number; level: string; source: string; path: string; status: number; message: string }[];
  note: string;
};
export type VercelData =
  | { configured: false; missing: string[] }
  | { configured: true; at: number; instance: { env: string; region: string; deployment: string; sha: string }; deployments: Dep[]; traffic: Traffic | null; error: string; trafficError: string };

const projectId = () => process.env.VERCEL_PROJECT_ID || '';
const token = () => process.env.VERCEL_TOKEN || '';
const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString(); return s ? `?${s}` : '';
};
const team = () => process.env.VERCEL_TEAM_ID || undefined;

function missing() {
  const m: string[] = [];
  if (!token()) m.push('VERCEL_TOKEN');
  if (!projectId()) m.push('VERCEL_PROJECT_ID');
  return m;
}

async function vget(path: string, signal?: AbortSignal) {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token()}` }, cache: 'no-store', signal });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    const hint = res.status === 401 || res.status === 403 ? ' (cek VERCEL_TOKEN dan VERCEL_TEAM_ID)' : res.status === 404 ? ' (cek VERCEL_PROJECT_ID)' : '';
    throw new Error(`Vercel API ${res.status}${hint}: ${t.slice(0, 160)}`);
  }
  return res;
}

async function deployments(): Promise<Dep[]> {
  const res = await vget(`/v7/deployments${qs({ projectId: projectId(), teamId: team(), limit: 10 })}`);
  const j: any = await res.json();
  const cur = process.env.VERCEL_DEPLOYMENT_ID || '';
  return (j.deployments || []).map((d: any): Dep => ({
    id: d.uid || d.id, name: d.name || '', url: d.url || '', state: d.readyState || d.state || '', target: d.target || 'preview',
    created: Number(d.created || d.createdAt || 0), ready: Number(d.ready || 0), building: Number(d.buildingAt || 0),
    commit: String(d.meta?.githubCommitMessage || d.meta?.gitlabCommitMessage || d.meta?.gitCommitMessage || '').split('\n')[0].slice(0, 140),
    ref: String(d.meta?.githubCommitRef || d.meta?.gitlabCommitRef || d.gitSource?.ref || ''),
    sha: String(d.meta?.githubCommitSha || d.gitSource?.sha || '').slice(0, 7),
    error: redact(String(d.errorMessage || '')).slice(0, 200),
    inspector: String(d.inspectorUrl || ''), current: (d.uid || d.id) === cur,
  }));
}

// Baca stream NDJSON beberapa detik, lalu putus. Hasilnya cuplikan log terbaru, bukan total sepanjang masa.
async function runtimeRows(deploymentId: string): Promise<any[]> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), STREAM_MS);
  const rows: any[] = [];
  try {
    const res = await vget(`/v1/projects/${encodeURIComponent(projectId())}/deployments/${encodeURIComponent(deploymentId)}/runtime-logs${qs({ teamId: team() })}`, ctl.signal);
    const reader = res.body!.getReader(); const dec = new TextDecoder(); let buf = '';
    // batas waktu juga dipasang di sini, jaga-jaga bila stream tidak ikut putus saat di-abort
    const stop = new Promise<{ done: true; value?: undefined }>((ok) => ctl.signal.addEventListener('abort', () => ok({ done: true }), { once: true }));
    while (rows.length < MAX_ROWS) {
      const { done, value } = await Promise.race([reader.read(), stop]);
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        try { rows.push(JSON.parse(line)); } catch { /* baris terpotong, lewati */ }
      }
    }
    ctl.abort();
  } catch (e: any) {
    if (e?.name !== 'AbortError' && !ctl.signal.aborted) throw e; // putus karena batas waktu = normal
  } finally {
    clearTimeout(timer);
  }
  return rows;
}

function summarize(deploymentId: string, rows: any[]): Traffic {
  const withReq = rows.filter((r) => Number(r.responseStatusCode) > 0);
  // Baris bersumber "request" adalah ringkasan satu permintaan. Bila tidak ada, pakai semua baris yang punya kode status.
  const reqRows = withReq.some((r) => r.source === 'request') ? withReq.filter((r) => r.source === 'request') : withReq;
  const now = Math.floor(Date.now() / 60000);
  const buckets = new Map<number, { req: number; err: number }>();
  const routes = new Map<string, { n: number; err: number }>();
  const status = { s2: 0, s3: 0, s4: 0, s5: 0 };
  for (const r of reqRows) {
    const code = Number(r.responseStatusCode); const m = Math.floor(Number(r.timestampInMs) / 60000);
    const b = buckets.get(m) || { req: 0, err: 0 }; b.req++; if (code >= 500) b.err++; buckets.set(m, b);
    if (code >= 500) status.s5++; else if (code >= 400) status.s4++; else if (code >= 300) status.s3++; else status.s2++;
    const key = `${r.requestMethod || 'GET'} ${String(r.requestPath || '').split('?')[0]}`.slice(0, 120);
    const x = routes.get(key) || { n: 0, err: 0 }; x.n++; if (code >= 500) x.err++; routes.set(key, x);
  }
  const minutes = Array.from({ length: 60 }, (_, i) => { const t = now - 59 + i; const b = buckets.get(t); return { t: t * 60000, req: b?.req || 0, err: b?.err || 0 }; });
  const times = rows.map((r) => Number(r.timestampInMs)).filter(Boolean);
  const errors = rows
    .filter((r) => r.level === 'error' || r.level === 'fatal' || Number(r.responseStatusCode) >= 500)
    .sort((a, b) => Number(b.timestampInMs) - Number(a.timestampInMs)).slice(0, 30)
    .map((r) => ({ at: Number(r.timestampInMs), level: String(r.level || ''), source: String(r.source || ''), path: String(r.requestPath || '').split('?')[0], status: Number(r.responseStatusCode) || 0, message: redact(String(r.message || '')).slice(0, 300) }));
  return {
    deploymentId, sampleFrom: times.length ? Math.min(...times) : 0, sampleTo: times.length ? Math.max(...times) : 0, rows: rows.length, requests: reqRows.length,
    status, minutes, routes: [...routes.entries()].map(([route, v]) => ({ route, ...v })).sort((a, b) => b.n - a.n).slice(0, 15), errors,
    note: 'Dihitung dari cuplikan log runtime Vercel yang terbaca beberapa detik, bukan total trafik. Untuk angka resmi lihat Vercel Analytics.',
  };
}

export async function vercelData(): Promise<VercelData> {
  const miss = missing();
  if (miss.length) return { configured: false, missing: miss };
  const c = g.__vercel;
  if (c && Date.now() - c.at < TTL) return c.data;

  let deps: Dep[] = []; let error = ''; let traffic: Traffic | null = null; let trafficError = '';
  try { deps = await deployments(); } catch (e: any) { error = redact(String(e?.message || e)); }
  // Deployment yang dibaca lognya: yang sedang berjalan (di Vercel), atau produksi terbaru yang siap (saat lokal)
  const target = process.env.VERCEL_DEPLOYMENT_ID || deps.find((d) => d.target === 'production' && d.state === 'READY')?.id || deps.find((d) => d.state === 'READY')?.id;
  if (target) {
    try { traffic = summarize(target, await runtimeRows(target)); } catch (e: any) { trafficError = redact(String(e?.message || e)); }
  } else if (!error) trafficError = 'Belum ada deployment yang siap untuk dibaca lognya.';

  const data: VercelData = {
    configured: true, at: Date.now(), deployments: deps, traffic, error, trafficError,
    instance: { env: process.env.VERCEL_ENV || '', region: process.env.VERCEL_REGION || '', deployment: process.env.VERCEL_DEPLOYMENT_ID || '', sha: (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) },
  };
  g.__vercel = { at: Date.now(), data };
  return data;
}
