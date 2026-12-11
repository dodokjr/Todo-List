import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendMail } from '@/lib/mail';
import { appUrl } from '@/lib/appurl';
import { sendPush } from '@/lib/push';
import { addDays, wibDay } from '@/lib/taskx';
export const dynamic = 'force-dynamic';
// Kirim email pengingat. Bawaan: tugas jatuh tempo hari ini, besok, atau sudah lewat. Bila tugas punya pengingat kustom
// (remind = 0/1/2/3/7 hari sebelum tenggat), email dikirim mulai hari itu. Satu kali per tenggat (reminded='1').
async function _GET(req: Request) {
  const sec = process.env.CRON_SECRET;
  if (!sec || req.headers.get('authorization') !== `Bearer ${sec}`) return NextResponse.json({ error: 'Dilarang' }, { status: 401 });
  const today = wibDay(); let sent = 0; let failed = 0;
  const users = new Map<string, Awaited<ReturnType<typeof db.userById>>>();
  for (const t of await db.dueTasks(addDays(today, 7))) {
    try {
      const trigger = t.remind ? addDays(t.due, -Number(t.remind)) : addDays(t.due, -1);
      if (trigger > today) continue; // belum waktunya
      const uid = t.assignee || t.createdBy;
      if (!users.has(uid)) users.set(uid, await db.userById(uid));
      const u = users.get(uid); if (!u) continue;
      const n = Math.round((Date.parse(t.due) - Date.parse(today)) / 86400000);
      const when = n < 0 ? 'sudah lewat' : n === 0 ? 'hari ini' : n === 1 ? 'besok' : `${n} hari lagi`;
      const ok = await sendMail(u.email, `Pengingat: ${t.title}`, `Halo ${u.name}, tugas "${t.title}" jatuh tempo ${when} (${t.due}). Buka: ${appUrl()}/dashboard/${t.workspaceId}`);
      const pushed = await sendPush(uid, { title: 'Pengingat tenggat', body: `"${t.title}" jatuh tempo ${when} (${t.due})`, href: `/dashboard/${t.workspaceId}`, tag: `due-${t.id}` }, { force: true }); // push tetap dikirim walau pengguna sedang online
      if (ok || pushed > 0) { await db.updateTask(t.id, { reminded: '1' }); sent++; }
    } catch (e) { failed++; console.error('[reminder]', t.id, e); } // satu email gagal tidak menghentikan yang lain
  }
  return NextResponse.json({ sent, failed });
}
export const GET = mon(_GET);
