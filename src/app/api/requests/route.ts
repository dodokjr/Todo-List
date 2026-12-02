import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { incomingFor, outgoingFor } from '@/lib/requests';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// Ringkasan: permintaan yang kamu kirim (out) dan permintaan masuk ke grup yang kamu admin-i (in)
async function _GET() {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  const [out, inc] = await Promise.all([outgoingFor(u), incomingFor(u)]);
  return NextResponse.json({ out, in: inc });
}
// Batalkan permintaan milikmu sendiri ({id})
async function _DELETE(req: Request) {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  const { id } = await req.json().catch(() => ({}));
  const r = await db.requestById(String(id));
  if (!r || r.userId !== u) return err('Permintaan tidak ditemukan', 404);
  await db.deleteRequest(r.id); emit(r.workspaceId, 'members');
  return NextResponse.json({ ok: 1 });
}
export const GET = mon(_GET);
export const DELETE = mon(_DELETE);
