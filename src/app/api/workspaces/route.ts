import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { mkWs } from '@/lib/ws';
import { tplById } from '@/lib/templates';
import { addDays, wibDay } from '@/lib/taskx';
import { emit } from '@/lib/bus';
import { pingAdmins } from '@/lib/chat';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// Buat grup ({name, visibility: 'public'|'private', description}),
// gabung lewat ID ({code}): grup publik langsung masuk, grup PRIVAT membuat permintaan yang harus disetujui admin (balasan 202 {pending:true}).
// gabung grup publik langsung ({joinId}).
async function _POST(req: Request) {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  const b = await req.json().catch(() => ({}));
  if (b.code || b.joinId) {
    const w = b.joinId ? await db.workspaceById(String(b.joinId)) : await db.workspaceByCode(String(b.code).trim().toUpperCase());
    if (!w || w.type !== 'team') return err('ID grup tidak ditemukan');
    if (b.joinId && w.visibility !== 'public') return err('Grup ini privat. Gabung memakai ID dari admin.', 403);
    if (await db.isMember(w.id, u)) return NextResponse.json(w);
    if (w.visibility === 'public') { await db.addMember({ workspaceId: w.id, userId: u, role: 'member' }); emit(w.id, 'members'); return NextResponse.json(w); }
    // Grup privat: tunggu persetujuan admin (tidak membuat duplikat)
    const dup = (await db.requestsByUser(u)).find((r) => r.workspaceId === w.id);
    if (!dup) {
      await db.createRequest({ id: nanoid(), workspaceId: w.id, userId: u, createdAt: new Date().toISOString() }); emit(w.id, 'members');
      await pingAdmins(w.id, 'group', { kind: 'join-request', wid: w.id, wsName: w.name, name: (await db.userById(u))?.name || 'Seseorang', at: Date.now() }, u); // admin langsung mendapat notifikasi
    }
    return NextResponse.json({ pending: true, already: !!dup, id: w.id, name: w.name }, { status: 202 });
  }
  if (!b.name?.trim()) return err('Nama grup wajib diisi');
  const vis = b.visibility === 'public' ? 'public' : 'private';
  const w = await mkWs(u, b.name.trim().slice(0, 60), 'team', vis, String(b.description || '').trim().slice(0, 140));
  // Template folder: buat tugas contoh (penanggung jawab = pembuat), tenggat dihitung dari hari ini
  const tpl = tplById(b.template);
  if (tpl) {
    const today = wibDay(); const now = Date.now();
    for (const [i, x] of tpl.tasks.entries()) {
      const items = (x.check || []).map((t) => ({ i: nanoid(6), t, d: false }));
      await db.createTask({ id: nanoid(), workspaceId: w.id, title: x.title, status: 'todo', priority: x.priority, due: addDays(today, x.day), assignee: u, start: '', checklist: items.length ? JSON.stringify(items) : '', timeSec: '0', timerStart: '', repeat: '', reminded: '', labels: x.labels || '', links: '', remind: '', createdBy: u, createdAt: new Date(now + i).toISOString() });
    }
  }
  return NextResponse.json(w);
}
export const POST = mon(_POST);
