import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { streakData } from '@/lib/mytasks';
import { offer } from '@/lib/revive';
import { aiEnabled } from '@/lib/gemini';
import { calcStreak } from '@/lib/streak';
export const dynamic = 'force-dynamic';
// Streak, lencana, dan ringkasan produktivitas pengguna. Dihitung dari log aktivitas; cache 60 detik per pengguna.
const g = globalThis as any;
const cache: Map<string, { t: number; d: unknown }> = g.__st || (g.__st = new Map());
async function _GET() {
  const u = await getUid(); if (!u) return NextResponse.json({ error: 'Belum login' }, { status: 401 });
  const hit = cache.get(u); if (hit && Date.now() - hit.t < 60000) return NextResponse.json(hit.d);
  const { done, frozen, evs } = await streakData(u);
  const d = { ...calcStreak(done, Date.now(), frozen), revive: aiEnabled() ? offer(done, evs) : null };
  if (cache.size > 500) cache.clear(); cache.set(u, { t: Date.now(), d });
  return NextResponse.json(d);
}
export const GET = mon(_GET);
