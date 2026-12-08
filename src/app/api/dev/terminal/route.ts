// Simpan sebagai: app/api/dev/terminal/route.ts
//
// PENTING: ini BUKAN shell. Input tidak pernah diteruskan ke child_process / exec / eval.
// Hanya nama perintah yang ada di COMMANDS di bawah yang bisa dijalankan.
import { NextRequest, NextResponse } from 'next/server';
import os from 'os';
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
};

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