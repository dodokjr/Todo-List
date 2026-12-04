import { mon } from '@/lib/monitor';
import { getSession, sessionValid } from '@/lib/auth';
import { db } from '@/lib/db';
import { on } from '@/lib/bus';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
async function _GET(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession().catch(() => null); const u = s?.uid;
  if (!s || !u || !(await db.isMember(params.id, u))) return new Response('Dilarang', { status: 403 });
  const enc = new TextEncoder(); let off = () => {}; let hb: any; let done = false;
  const end = (c?: ReadableStreamDefaultController) => { if (done) return; done = true; off(); clearInterval(hb); try { c?.close(); } catch {} };
  const stream = new ReadableStream({
    start(c) {
      // Koneksi yang sudah putus tidak lagi dibiarkan menumpuk pendengar di bus
      const send = (t: string) => { try { c.enqueue(enc.encode(`data: ${t}\n\n`)); } catch { end(c); } };
      try { c.enqueue(enc.encode('retry: 2000\n\n')); } catch {}
      send('ready'); off = on(params.id, send); hb = setInterval(async () => {
        if (!(await sessionValid(s.uid, s.v).catch(() => true))) return end(c);
        send('ping');
      }, 25000);
      req.signal.addEventListener('abort', () => end(c));
    },
    cancel() { end(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } });
}
export const GET = mon(_GET);
