import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { emit } from '@/lib/bus';
import { limited } from '@/lib/limit';
import { ping } from '@/lib/chat';
export const dynamic = 'force-dynamic';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
type P = { params: { id: string } };
// Chat hanya untuk grup tim, dan hanya anggota yang boleh baca/kirim
async function who(id: string) {
  const u = await getUid(); if (!u || !(await db.isMember(id, u))) return null;
  const w = await db.workspaceById(id); return w && w.type === 'team' ? u : null;
}
const view = (m: { id: string; userId: string; text: string; createdAt: string }, name: string) => ({ id: m.id, userId: m.userId, name, text: m.text, createdAt: m.createdAt });
// Riwayat: 100 pesan terakhir
export async function GET(_: Request, { params }: P) {
  if (!(await who(params.id))) return err('Dilarang', 403);
  const ms = await db.listMessages(params.id, 100); const names = new Map<string, string>();
  for (const id of new Set(ms.map((m) => m.userId))) names.set(id, (await db.userById(id))?.name || 'Mantan anggota');
  return NextResponse.json(ms.map((m) => view(m, names.get(m.userId)!)));
}
// Kirim pesan ({text}); dikirim ke semua anggota lewat SSE sebagai "chat+{json}"
export async function POST(req: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  if (limited(`chat:${u}`, 20, 10000)) return err('Terlalu cepat, tunggu sebentar', 429);
  const b = await req.json().catch(() => ({})); const text = String(b.text || '').trim().slice(0, 1000);
  if (!text) return err('Pesan kosong');
  const m = { id: nanoid(), workspaceId: params.id, userId: u, text, createdAt: new Date().toISOString() };
  // Simpan pesan sambil mengambil nama pengirim, nama grup, dan anggota (paralel) supaya pesan langsung terkirim begitu tersimpan
  const [, self, w, mem] = await Promise.all([db.addMessage(m), db.userById(u), db.workspaceById(params.id), db.listMembers(params.id).catch(() => [])]);
  const out = view(m, self?.name || '?');
  emit(params.id, 'chat+' + JSON.stringify(out));
  // Teruskan juga ke kotak masuk pribadi tiap anggota lain, supaya mereka dapat notifikasi + suara walau sedang tidak membuka grup ini
  try {
    const note = { id: m.id, wid: params.id, wsName: w?.name || 'Grup', userId: u, name: out.name, text: text.slice(0, 120) };
    for (const x of mem) if (x.userId !== u) ping(x.userId, 'gchat', note);
  } catch {}
  return NextResponse.json(out);
}
// Hapus pesan: milik sendiri, atau admin boleh menghapus pesan siapa pun
export async function DELETE(req: Request, { params }: P) {
  const u = await who(params.id); if (!u) return err('Dilarang', 403);
  const { id } = await req.json().catch(() => ({})); const m = await db.messageById(String(id));
  if (!m || m.workspaceId !== params.id) return err('Pesan tidak ditemukan', 404);
  if (m.userId !== u && (await db.memberRole(params.id, u)) !== 'admin') return err('Tidak bisa menghapus pesan ini', 403);
  await db.deleteMessage(m.id); emit(params.id, 'chat-' + m.id); return NextResponse.json({ ok: 1 });
}
