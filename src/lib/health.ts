// Kesehatan server, database, dan konfigurasi untuk dashboard developer
import os from 'os';
import { fsRaw } from './db/firestore';
import { sheetsIo } from './db/sheets';
import { M, snapshot } from './monitor';

export type Ping = { name: string; used: boolean; ok: boolean; ms: number; error: string };
export type Issue = { level: 'error' | 'warning'; text: string };

const g = globalThis as any;
const mb = (b: number) => Math.round(b / 1048576);

export async function serverInfo() {
  const cpu0 = process.cpuUsage();
  const t0 = process.hrtime.bigint();
  await new Promise((r) => setTimeout(r, 100));
  const elapsedUs = Number(process.hrtime.bigint() - t0) / 1000;
  const cpu = process.cpuUsage(cpu0);
  const mem = process.memoryUsage();
  return {
    uptimeSec: Math.round(process.uptime()),
    cpuPct: Math.round(((cpu.user + cpu.system) / elapsedUs) * 100), // proses ini, % dari satu inti
    lagMs: Math.max(0, Math.round(elapsedUs / 1000 - 100)),
    rssMB: mb(mem.rss), heapUsedMB: mb(mem.heapUsed), heapTotalMB: mb(mem.heapTotal),
    ramUsedMB: mb(os.totalmem() - os.freemem()), ramTotalMB: mb(os.totalmem()),
    load: os.loadavg().map((n) => Math.round(n * 100) / 100), cores: os.cpus().length,
    node: process.version, platform: `${process.platform} ${process.arch}`, env: process.env.NODE_ENV || '',
  };
}

async function ping(name: string, used: boolean, fn: () => Promise<unknown>): Promise<Ping> {
  if (!used) return { name, used, ok: false, ms: 0, error: '' };
  const t = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([fn(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('Tidak merespons dalam 5 detik')), 5000); })]);
    return { name, used, ok: true, ms: Date.now() - t, error: '' };
  } catch (e: any) {
    return { name, used, ok: false, ms: Date.now() - t, error: String(e?.message || e).slice(0, 200) };
  } finally {
    clearTimeout(timer);
  }
}

// Di-cache 60 detik supaya pemantauan tidak menghabiskan kuota database
export async function pingDatabases(): Promise<{ at: number; list: Ping[] }> {
  const c = g.__ping;
  if (c && Date.now() - c.at < 60000) return c;
  const list = await Promise.all([
    ping('Firestore', process.env.DB_DRIVER !== 'sheets', () => fsRaw().collection('users').limit(1).get()),
    ping('Google Sheets', !!(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY), () => sheetsIo.api().spreadsheets.get({ spreadsheetId: sheetsIo.sid(), fields: 'spreadsheetId' })),
  ]);
  return (g.__ping = { at: Date.now(), list });
}

export function findIssues(server: Awaited<ReturnType<typeof serverInfo>>, pings: Ping[]): Issue[] {
  const out: Issue[] = [];
  const add = (level: Issue['level'], when: unknown, text: string) => { if (when) out.push({ level, text }); };
  const env = process.env;
  const s = snapshot();

  for (const p of pings) {
    add('error', p.used && !p.ok, `${p.name} tidak bisa dihubungi: ${p.error}`);
    add('warning', p.ok && p.ms > 1500, `${p.name} lambat (${p.ms} ms)`);
  }
  add('error', (env.JWT_SECRET?.length || 0) < 32, 'JWT_SECRET kosong atau kurang dari 32 karakter');
  add('error', !env.CAPTCHA_SECRET, 'CAPTCHA_SECRET belum diisi');
  add('warning', !env.SMTP_HOST && !(env.EMAILJS_SERVICE_ID && env.EMAILJS_TEMPLATE_ID && env.EMAILJS_PUBLIC_KEY && env.EMAILJS_PRIVATE_KEY), 'EmailJS (EMAILJS_*) atau SMTP belum diisi: OTP reset password tidak terkirim');
  add('warning', !env.SMTP_HOST && !env.EMAILJS_VERIFY_TEMPLATE_ID, 'EMAILJS_VERIFY_TEMPLATE_ID (atau SMTP) belum diisi: tautan aktivasi saat ganti email tidak terkirim');
  add('warning', !env.GEMINI_API_KEY, 'GEMINI_API_KEY belum diisi: fitur AI nonaktif');
  add('warning', !env.APP_URL, 'APP_URL belum diisi: tautan di email memakai alamat bawaan https://todolistapss.vercel.app');
  add('warning', env.DEV_PASSWORD && env.DEV_PASSWORD.length < 12, 'DEV_PASSWORD terlalu pendek (disarankan minimal 12 karakter)');
  add('warning', M.fo.active === 'sheets' && env.DB_DRIVER !== 'sheets', 'Database sedang memakai cadangan Google Sheets (failover)');
  add('error', s.req60 >= 20 && s.err60 / s.req60 > 0.05, `Tingkat error tinggi: ${s.err60} dari ${s.req60} permintaan dalam 60 menit`);
  add('warning', s.p95 > 3000, `Respons lambat: p95 ${s.p95} ms`);
  for (const [name, used, limit] of [['baca', s.db.firestore.reads, s.quota.reads], ['tulis', s.db.firestore.writes, s.quota.writes], ['hapus', s.db.firestore.deletes, s.quota.deletes]] as const) {
    add('warning', used >= limit * 0.8, `Kuota ${name} Firestore sudah ${Math.round((used / limit) * 100)}% (perkiraan)`);
  }
  add('warning', server.heapUsedMB > 512, `Pemakaian heap tinggi (${server.heapUsedMB} MB)`);
  add('warning', server.lagMs > 100, `Server tersendat (jeda event loop ${server.lagMs} ms)`);
  return out;
}
