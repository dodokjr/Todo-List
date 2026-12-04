import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { aiReport, sum, type Count } from '@/lib/aiusage';
import { aiEnabled } from '@/lib/gemini';
import { wibDay } from '@/lib/taskx';
export const dynamic = 'force-dynamic';

const zero = (): Count => ({ calls: 0, errors: 0, input: 0, output: 0, think: 0, total: 0 });

export async function GET() {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const { today, rows, recent } = await aiReport(30);
  const byDay = new Map(rows.map((r) => [r.day, r.usage]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = wibDay(Date.now() - (29 - i) * 864e5);
    return { day, ...sum(zero(), byDay.get(day) || zero()) };
  });
  const group = (key: 'models' | 'features' | 'users') => {
    const all: Record<string, Count> = {};
    for (const r of rows) for (const [name, c] of Object.entries(r.usage[key])) all[name] = sum(all[name] || zero(), c);
    return Object.entries(all).map(([name, c]) => ({ name, ...c })).sort((a, b) => b.total - a.total);
  };

  const names = new Map<string, string>();
  const nameOf = async (id: string) => {
    if (!names.has(id)) names.set(id, (id === 'sistem' ? 'Sistem (cron)' : (await db.userById(id))?.name) || 'Akun terhapus');
    return names.get(id)!;
  };
  const users = [];
  for (const u of group('users').slice(0, 10)) users.push({ ...u, name: await nameOf(u.name) });
  const calls = [];
  for (const c of recent.slice(0, 20)) calls.push({ ...c, user: await nameOf(c.user) });

  return NextResponse.json({
    enabled: aiEnabled(),
    budget: Number(process.env.AI_DAILY_TOKEN_BUDGET) || 0,
    today, days, models: group('models'), features: group('features'), users, recent: calls,
  });
}
