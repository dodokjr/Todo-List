import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { clearLogs, getLogs, redact } from '@/lib/logs';
import { findIssues, pingDatabases, serverInfo } from '@/lib/health';
import { M, snapshot } from '@/lib/monitor';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// serverInfo() menunggu 100 ms untuk mengukur CPU; hasilnya dipakai ulang 5 detik agar beberapa tab dashboard tidak berlipat ganda
const g = globalThis as any;
async function cachedServer() {
  const c = g.__si as { at: number; v: Awaited<ReturnType<typeof serverInfo>> } | undefined;
  if (c && Date.now() - c.at < 5000) return c.v;
  const v = await serverInfo(); g.__si = { at: Date.now(), v }; return v;
}
const denied = () => NextResponse.json({ error: 'Dilarang' }, { status: 403 });

// Sengaja tidak dibungkus mon() agar polling dashboard tidak mengisi statistik trafik
export async function GET() {
  if (!(await isDev())) return denied();
  const [server, db] = await Promise.all([cachedServer(), pingDatabases()]);
  const list = db.list.map((p) => ({ ...p, error: redact(p.error) }));
  const snap = snapshot();
  return NextResponse.json({
    server,
    traffic: { minutes: snap.minutes.map((m) => ({ t: m.t, req: m.req, err: m.err })), req60: snap.req60, err60: snap.err60, p95: snap.p95 },
    db: { at: db.at, list },
    issues: findIssues(server, list),
    logs: getLogs().slice(0, 100).map((l) => ({ ...l, detail: l.detail.slice(0, 600) })), // respons ringan: 100 terbaru, detail dipangkas
    events: M.fo.events.slice(0, 10).map((e) => ({ ...e, text: redact(e.text) })),
  });
}

export async function DELETE() {
  if (!(await isDev())) return denied();
  clearLogs();
  return NextResponse.json({ ok: 1 });
}
