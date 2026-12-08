import { NextResponse } from 'next/server';
import { isDev } from '@/lib/dev';
import { vercelData } from '@/lib/vercel';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 30;

// Sengaja tidak dibungkus mon() agar polling dashboard tidak mengisi statistik trafik
export async function GET() {
  if (!(await isDev())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  return NextResponse.json(await vercelData());
}
