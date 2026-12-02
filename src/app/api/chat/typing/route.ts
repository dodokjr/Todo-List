import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { limited } from '@/lib/limit';
import { myContact, peerOf, ping } from '@/lib/chat';
export const dynamic = 'force-dynamic';
// Sinyal "sedang mengetik" ke lawan bicara: {contactId, typing: true|false}. Tidak disimpan, hanya diteruskan lewat SSE ("typing+{json}").
async function _POST(req: Request) {
  const me = await getUid(); const b = await req.json().catch(() => ({}));
  const c = await myContact(String(b.contactId || ''), me); if (!c || !me) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  if (limited(`typing:${me}`, 40, 10000)) return NextResponse.json({ ok: 1 }); // lewat batas: abaikan tanpa error
  ping(peerOf(c, me), 'typing', { contactId: c.id, on: b.typing !== false });
  return NextResponse.json({ ok: 1 });
}
export const POST = mon(_POST);
