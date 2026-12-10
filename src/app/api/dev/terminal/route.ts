// Simpan sebagai: app/api/dev/terminal/route.ts
//
// PENTING: ini BUKAN shell. Input tidak pernah diteruskan ke child_process / exec / eval.
// Hanya nama perintah yang ada di COMMANDS di bawah yang bisa dijalankan.
import { NextRequest, NextResponse } from 'next/server';
import os from 'os';
import { nanoid } from 'nanoid';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { isOnline, onlineIds } from '@/lib/presence';
import { revokeSessions } from '@/lib/auth';
import { purgeUser } from '@/lib/purge';
import { forcedByEnv, getMaint, setMaint } from '@/lib/maintenance';
import { M } from '@/lib/monitor';
import type { Alert, User, Workspace } from '@/lib/types';
// Autentikasi: memakai handler GET milik /api/dev/system yang sudah ada. Handler itu memeriksa sesi developer
// dan membalas 403 bila belum login, jadi aturan loginnya selalu sama dengan seluruh dashboard.
// Dipanggil langsung sebagai fungsi (tanpa request jaringan), dan hanya data di memori yang dibaca.
import { GET as sessionCheck } from '../system/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Bawaan menolak: error atau respons selain 200 dianggap belum login.
async function isDeveloper(req: NextRequest): Promise<boolean> {
  try {
    const probe = new NextRequest(new URL('/api/dev/system', req.url), { headers: req.headers });
    const res = await sessionCheck(probe);
    return res.status === 200;
  } catch { return false; }
}

type Cmd = { desc: string; run: (args: string[]) => string | Promise<string> };
const mb = (n: number) => `${Math.round(n / 1048576)} MB`;
const up = (s: number) => `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} m ${Math.floor(s % 60)} d`;

// Nilai rahasia TIDAK PERNAH ditampilkan, hanya terisi/kosong.
const ENV_PUBLIC = ['DB_DRIVER', 'DB_FALLBACK', 'NODE_ENV'];
const ENV_SECRET = ['GEMINI_API_KEY', 'GOOGLE_SHEET_ID', 'GOOGLE_CLIENT_EMAIL', 'GOOGLE_PRIVATE_KEY', 'JWT_SECRET', 'DEV_USERNAME', 'DEV_PASSWORD'];

const COMMANDS: Record<string, Cmd> = {
  help: { desc: 'daftar perintah', run: () => ['Perintah tersedia:', ...Object.entries(COMMANDS).map(([k, v]) => `  ${k.padEnd(8)} ${v.desc}`), '  clear    bersihkan layar'].join('\n') },
  status: { desc: 'ringkasan server', run: () => [`uptime     ${up(process.uptime())}`, `node       ${process.version}`, `platform   ${process.platform} (${os.cpus().length || '?'} inti)`, `lingkungan ${process.env.NODE_ENV}`, `memori     ${mb(process.memoryUsage().rss)}`].join('\n') },
  mem: { desc: 'pemakaian memori', run: () => { const m = process.memoryUsage(); return [`rss    ${mb(m.rss)}`, `heap   ${mb(m.heapUsed)} / ${mb(m.heapTotal)}`, `ram    ${mb(os.totalmem() - os.freemem())} / ${mb(os.totalmem())}`].join('\n'); } },
  env: { desc: 'status variabel lingkungan', run: () => [...ENV_PUBLIC.map((k) => `${k.padEnd(20)} ${process.env[k] || '(kosong)'}`), ...ENV_SECRET.map((k) => `${k.padEnd(20)} ${process.env[k] ? 'terisi' : 'KOSONG'}`)].join('\n') },
  date: { desc: 'waktu server (WIB)', run: () => new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'full', timeStyle: 'long' }) },
  whoami: { desc: 'pengguna saat ini', run: () => 'developer' },
  echo: { desc: 'cetak teks', run: (a) => a.join(' ') },
  maint: { desc: 'maint [on|off] [pesan] : mode maintenance', run: async (a) => {
    const sub = (a[0] || 'status').toLowerCase();
    if (sub === 'on') { const v = await setMaint(true, a.slice(1).join(' ')); return `Maintenance AKTIF sejak ${v.since}. Pengguna melihat halaman pemeliharaan; dashboard developer tetap terbuka.`; }
    if (sub === 'off') { await setMaint(false); return forcedByEnv() ? 'Baris di database dihapus, TAPI MAINTENANCE_MODE=1 di .env masih memaksa maintenance aktif.' : 'Maintenance dimatikan. Pengguna kembali normal dalam ±20 detik.'; }
    const m = await getMaint(true);
    return m.on ? `AKTIF${m.forced ? ' (dipaksa .env)' : ''}\nsejak   ${m.since || '-'}\npesan   ${m.message || '(bawaan)'}\neta     ${m.eta || '-'}` : 'Nonaktif';
  } },
  stats: { desc: 'jumlah pengguna, folder, tugas, pesan', run: async () => {
    const [u, w, t, m] = await Promise.all([db.listUsers(), db.listAllWorkspaces(), db.listAllTasks(), db.listAllMessages()]);
    return [`pengguna  ${u.length} (online ${onlineIds().length})`, `folder    ${w.length} (tim ${w.filter((x) => x.type === 'team').length})`, `tugas     ${t.length} (selesai ${t.filter((x) => x.status === 'done').length})`, `pesan     ${m.length}`].join('\n');
  } },
  db: { desc: 'database aktif (Firestore / Sheets)', run: () => `mode ${M.fo.mode}, aktif ${process.env.DB_DRIVER === 'sheets' ? 'sheets' : M.fo.active}${M.fo.dirty ? ', ada data belum disinkron' : ''}` },
  online: { desc: 'pengguna yang sedang online', run: async () => {
    const ids = onlineIds(); if (!ids.length) return 'Tidak ada yang online di instance ini.';
    const us = await Promise.all(ids.slice(0, 30).map((i) => db.userById(i)));
    return us.filter(Boolean).map((u) => `${u!.id.slice(0, 8)}  ${u!.name} <${u!.email}>`).join('\n');
  } },
  users: { desc: 'users [kata] : daftar pengguna', run: async (a) => {
    const q = a.join(' ').toLowerCase(); const all = await db.listUsers();
    const f = all.filter((u) => !q || `${u.name} ${u.email} ${u.id}`.toLowerCase().includes(q));
    if (!f.length) return 'Tidak ada pengguna yang cocok.';
    return [...f.slice(0, 25).map((u) => `${u.id.slice(0, 8)}  ${isOnline(u.id) ? '●' : '○'} ${u.name} <${u.email}>`), f.length > 25 ? `… ${f.length - 25} lagi, persempit pencarian` : '', `total ${f.length}/${all.length}`].filter(Boolean).join('\n');
  } },
  user: { desc: 'user <email|id> : detail pengguna', run: async (a) => {
    const u = await findUser(a[0]); const ws = await db.listWorkspaces(u.id);
    const rows = await Promise.all(ws.slice(0, 15).map(async (w) => { const t = (await db.listTasks(w.id)).filter((x) => x.assignee === u.id || (!x.assignee && x.createdBy === u.id)); return `  ${w.code}  ${w.name} [${w.type}/${await db.memberRole(w.id, u.id)}]  tugas ${t.length} (aktif ${t.filter((x) => x.status !== 'done').length})`; }));
    return [`id        ${u.id}`, `nama      ${u.name}`, `email     ${u.email}`, `status    ${isOnline(u.id) ? 'online' : 'offline'}`, `terakhir  ${u.lastSeen || '-'}`, `folder    ${ws.length}`, ...rows].join('\n');
  } },
  kick: { desc: 'kick <email|id> : paksa keluar dari semua perangkat', run: async (a) => { const u = await findUser(a[0]); await revokeSessions(u.id); return `Semua sesi ${u.name} dicabut.`; } },
  deluser: { desc: 'deluser <email|id> ya : hapus pengguna + datanya', run: async (a) => {
    const u = await findUser(a[0]);
    if (a[1] !== 'ya') return `Ini MENGHAPUS ${u.name} <${u.email}> beserta folder pribadi, keanggotaan, teman, dan chat-nya.\nUlangi: deluser ${a[0]} ya`;
    await purgeUser(u.id); return `Pengguna ${u.name} dihapus.`;
  } },
  ws: { desc: 'ws [kata|kode] : folder / detail folder', run: async (a) => {
    const q = a.join(' ').trim(); const all = await db.listAllWorkspaces();
    const one = q ? all.find((w) => w.code === q.toUpperCase() || w.id === q) : null;
    if (one) {
      const [mem, tasks] = await Promise.all([db.listMembers(one.id), db.listTasks(one.id)]);
      const names = await Promise.all(mem.slice(0, 30).map(async (m) => `  ${m.role.padEnd(6)} ${(await db.userById(m.userId))?.name || m.userId}`));
      const by = (s: string) => tasks.filter((t) => t.status === s).length;
      return [`id      ${one.id}`, `kode    ${one.code}`, `nama    ${one.name} [${one.type}/${one.visibility || 'private'}]`, `tugas   ${tasks.length} (todo ${by('todo')}, jalan ${by('doing')}, selesai ${by('done')})`, `anggota ${mem.length}`, ...names].join('\n');
    }
    const f = all.filter((w) => !q || `${w.name} ${w.code}`.toLowerCase().includes(q.toLowerCase()));
    return f.length ? [...f.slice(0, 25).map((w) => `${w.code}  ${w.name} [${w.type}]`), `total ${f.length}/${all.length}`].join('\n') : 'Tidak ada folder yang cocok.';
  } },
  tasks: { desc: 'tasks <kode|id folder> [n] : tugas di folder', run: async (a) => {
    const w = await findWs(a[0]); const n = Math.min(Math.max(Number(a[1]) || 15, 1), 50);
    const ts = (await db.listTasks(w.id)).sort((x, y) => (x.due || '').localeCompare(y.due || ''));
    return ts.length ? [...ts.slice(0, n).map((t) => `${(t.due || '-').padEnd(10)} ${t.status.padEnd(5)} ${t.priority.padEnd(6)} ${t.title}`), `menampilkan ${Math.min(n, ts.length)}/${ts.length}`].join('\n') : 'Folder ini belum punya tugas.';
  } },
  announce: { desc: 'announce <pesan> : kirim alert ke semua pengguna', run: async (a) => {
    const message = a.join(' ').trim().slice(0, 500); if (!message) throw new Error('Isi pesan pengumuman.');
    const now = Date.now(); const al: Alert = { id: nanoid(), kind: 'info', title: 'Pengumuman', message, target: 'all', daily: '', createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 864e5).toISOString() };
    await db.addAlert(al); const ids = onlineIds(); for (const id of ids) emit('u:' + id, 'alert+' + JSON.stringify(al));
    return `Terkirim ke ${ids.length} pengguna online; yang offline melihatnya saat membuka aplikasi (24 jam).`;
  } },
};

async function findUser(q?: string): Promise<User> {
  if (!q) throw new Error('Sebutkan email atau id pengguna.');
  const u = (await db.userByEmail(q.toLowerCase())) || (await db.userById(q)) || (await db.listUsers()).find((x) => x.id.startsWith(q) && q.length >= 6) || null;
  if (!u) throw new Error('Pengguna tidak ditemukan.'); return u;
}
async function findWs(q?: string): Promise<Workspace> {
  if (!q) throw new Error('Sebutkan kode atau id folder.');
  const w = (await db.workspaceByCode(q.toUpperCase())) || (await db.workspaceById(q)); if (!w) throw new Error('Folder tidak ditemukan.'); return w;
}

// Pembatas laju sederhana (per instance): maksimal 30 perintah per menit
const hits: number[] = [];

export async function POST(req: NextRequest) {
  if (!(await isDeveloper(req))) return NextResponse.json({ error: 'Tidak diizinkan.' }, { status: 403 });

  const now = Date.now();
  while (hits.length && now - hits[0] > 60_000) hits.shift();
  if (hits.length >= 30) return NextResponse.json({ ok: false, output: 'Terlalu banyak perintah. Tunggu sebentar.' }, { status: 429 });
  hits.push(now);

  const body = await req.json().catch(() => ({}));
  const raw = typeof body?.cmd === 'string' ? body.cmd.trim().slice(0, 200) : '';
  if (!raw) return NextResponse.json({ ok: false, output: 'Perintah kosong.' }, { status: 400 });

  const [name, ...args] = raw.split(/\s+/);
  const cmd = Object.prototype.hasOwnProperty.call(COMMANDS, name) ? COMMANDS[name] : null;
  console.info('[dev-terminal]', raw); // jejak audit di log server
  if (!cmd) return NextResponse.json({ ok: false, output: `Perintah tidak dikenal: ${name}. Ketik help.` });

  try { return NextResponse.json({ ok: true, output: (await cmd.run(args)) || '(tanpa keluaran)' }); }
  catch (e) { return NextResponse.json({ ok: false, output: `Gagal: ${e instanceof Error ? e.message : 'kesalahan tak dikenal'}` }); }
}