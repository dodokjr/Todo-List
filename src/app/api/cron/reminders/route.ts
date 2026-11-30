import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendMail } from '@/lib/mail';
export const dynamic = 'force-dynamic';
const WIB = 7 * 3600000; // tanggal dihitung dalam WIB, bukan UTC
const day = (ms: number) => new Date(ms + WIB).toISOString().slice(0, 10);
// Kirim email pengingat untuk tugas yang jatuh tempo hari ini, besok, atau sudah lewat. Satu kali per tenggat.
export async function GET(req: Request) {
  const sec = process.env.CRON_SECRET;
  if (!sec || req.headers.get('authorization') !== `Bearer ${sec}`) return NextResponse.json({ error: 'Dilarang' }, { status: 401 });
  const today = day(Date.now()); const up = day(Date.now() + 86400000); let sent = 0; let failed = 0;
  const users = new Map<string, Awaited<ReturnType<typeof db.userById>>>();
  for (const t of await db.dueTasks(up)) {
    try {
      const uid = t.assignee || t.createdBy;
      if (!users.has(uid)) users.set(uid, await db.userById(uid));
      const u = users.get(uid); if (!u) continue;
      const when = t.due < today ? 'sudah lewat' : t.due === today ? 'hari ini' : 'besok';
      const ok = await sendMail(u.email, `Pengingat: ${t.title}`, `Halo ${u.name}, tugas "${t.title}" jatuh tempo ${when} (${t.due}). Buka: ${process.env.APP_URL || 'http://localhost:3000'}/dashboard/${t.workspaceId}`);
      if (ok) { await db.updateTask(t.id, { reminded: '1' }); sent++; }
    } catch (e) { failed++; console.error('[reminder]', t.id, e); } // satu email gagal tidak menghentikan yang lain
  }
  return NextResponse.json({ sent, failed });
}
