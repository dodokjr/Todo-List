import { mon } from '@/lib/monitor';
import { getSession, sessionValid } from '@/lib/auth';
import { connect, disconnect, touch } from '@/lib/presence';
import { on } from '@/lib/bus';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// Koneksi SSE yang tetap terbuka selama pengguna membuka aplikasi: terbuka = online, putus = offline (setelah jeda singkat).
// 'X-Accel-Buffering: no' mencegah nginx/proxy menahan event (tanpa ini pesan chat bisa tertunda sampai buffer penuh).
// 'retry: 2000' membuat browser menyambung ulang dalam 2 detik, bukan ~3 detik bawaan.
async function _GET(req: Request) {
  const s = await getSession().catch(() => null); const u = s?.uid; if (!s || !u) return new Response('Belum login', { status: 401 });
  const enc = new TextEncoder(); let end = () => {};
  const stream = new ReadableStream({
    start(c) {
      let done = false; let hb: any; let off = () => {};
      end = () => { if (done) return; done = true; clearInterval(hb); off(); disconnect(u); try { c.close(); } catch {} };
      const send = (t: string) => { try { c.enqueue(enc.encode(`data: ${t}\n\n`)); } catch { end(); } };
      try { c.enqueue(enc.encode('retry: 2000\n\n')); } catch {}
      connect(u); send('ready');
      // Kotak masuk pribadi: pesan chat, permintaan teman, tugas, dan alert dari developer ('u:<id>' di lib/bus)
      off = on('u:' + u, send);
      hb = setInterval(async () => {
        if (!(await sessionValid(u, s.v).catch(() => true))) return end();
        send('ping'); if (!done) touch(u);
      }, 25000);
      req.signal.addEventListener('abort', end);
    },
    cancel() { end(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } });
}
export const GET = mon(_GET);
