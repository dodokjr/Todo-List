import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { clearLogs, getLogs, redact } from '@/lib/logs';
import { findIssues, pingDatabases, serverInfo } from '@/lib/health';
import { M, snapshot } from '@/lib/monitor';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const denied = () => NextResponse.json({ error: 'Dilarang' }, { status: 403 });

// Sengaja tidak dibungkus mon() agar polling dashboard tidak mengisi statistik trafik
export async function GET() {
  if (!(await isDev())) return denied();
  const [server, db] = await Promise.all([serverInfo(), pingDatabases()]);
  const list = db.list.map((p) => ({ ...p, error: redact(p.error) }));
  const snap = snapshot();
  return NextResponse.json({
    server,
    traffic: { minutes: snap.minutes.map((m) => ({ t: m.t, req: m.req, err: m.err })), req60: snap.req60, err60: snap.err60, p95: snap.p95 },
    db: { at: db.at, list },
    issues: findIssues(server, list),
    logs: getLogs(),
    events: M.fo.events.slice(0, 10).map((e) => ({ ...e, text: redact(e.text) })),
  });
}

export async function DELETE() {
  if (!(await isDev())) return denied();
  clearLogs();
  return NextResponse.json({ ok: 1 });
}
