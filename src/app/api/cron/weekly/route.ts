import { appUrl } from '@/lib/appurl';
import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendMail } from '@/lib/mail';
import { gemini, aiEnabled } from '@/lib/gemini';
import { calcStreak } from '@/lib/streak';
import { revivedDays } from '@/lib/revive';
import { wibDay, addDays } from '@/lib/taskx';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
// Ringkasan mingguan lewat email (jadwalkan tiap Senin pagi dengan header Authorization: Bearer CRON_SECRET).
// Berisi tugas selesai, jam fokus, tugas terlambat, dan streak. Bila GEMINI_API_KEY diatur, ditambah kalimat penyemangat dari Gemini.
// Parameter ?dry=1 hanya menghitung tanpa mengirim email.
async function _GET(req: Request) {
  const sec = process.env.CRON_SECRET;
  if (!sec || req.headers.get('authorization') !== `Bearer ${sec}`) return NextResponse.json({ error: 'Dilarang' }, { status: 401 });
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const today = wibDay(); const from = addDays(today, -6); let sent = 0; let skipped = 0; let failed = 0;
  for (const u of await db.listUsers()) {
    try {
      const ws = await db.listWorkspaces(u.id);
      const [evs, tasks] = await Promise.all([Promise.all(ws.map((w) => db.listEvents(w.id).catch(() => []))), Promise.all(ws.map((w) => db.listTasks(w.id).catch(() => [])))]);
      const mine = evs.flat().filter((e) => e.userId === u.id);
      const done = mine.filter((e) => e.type === 'activity' && e.text === 'memindahkan ke "Selesai"').map((e) => e.createdAt);
      const week = done.filter((t) => wibDay(Date.parse(t)) >= from).length;
      const focusSec = mine.filter((e) => e.type === 'time' && wibDay(Date.parse(e.createdAt)) >= from).reduce((a, e) => a + (Number(e.data) || 0), 0);
      const open = tasks.flat().filter((t) => t.status !== 'done' && (t.assignee ? t.assignee === u.id : t.createdBy === u.id));
      const late = open.filter((t) => t.due && t.due < today).length;
      const soon = open.filter((t) => t.due >= today && t.due <= addDays(today, 6)).length;
      if (!week && !focusSec && !open.length) { skipped++; continue; } // tidak ada aktivitas sama sekali
      const st = calcStreak(done, Date.now(), revivedDays(mine));
      const hrs = `${Math.floor(focusSec / 3600)} jam ${Math.floor((focusSec % 3600) / 60)} menit`;
      let note = '';
      if (aiEnabled()) {
        try { note = await gemini(`Tulis 1-2 kalimat singkat, hangat, dan memotivasi dalam bahasa Indonesia untuk ${u.name.split(/\s+/)[0]} berdasarkan ringkasan produktivitas mingguan: ${week} tugas selesai, ${hrs} fokus, ${late} tugas terlambat, ${soon} tugas jatuh tempo minggu ini, streak ${st.current} hari. Jangan memakai markdown, jangan menyebut angka yang tidak ada.`, { temperature: 0.8, maxTokens: 200, feature: 'weekly', user: u.id }); } catch {}
      }
      const body = `Halo ${u.name},\n\nRingkasan 7 hari terakhir di TodoFlow:\n- Tugas selesai: ${week}\n- Waktu fokus tercatat: ${hrs}\n- Tugas terlambat: ${late}\n- Jatuh tempo minggu ini: ${soon}\n- Streak saat ini: ${st.current} hari (terbaik ${st.best})\n${note ? `\n${note}\n` : ''}\nBuka: ${appUrl()}/dashboard/hari-ini`;
      if (dry) { sent++; continue; }
      if (await sendMail(u.email, `Ringkasan mingguanmu: ${week} tugas selesai`, body)) sent++; else skipped++;
    } catch (e) { failed++; console.error('[weekly]', u.id, e); }
  }
  return NextResponse.json({ sent, skipped, failed, dry });
}
export const GET = mon(_GET);
