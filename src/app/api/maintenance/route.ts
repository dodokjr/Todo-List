import { NextResponse } from 'next/server';
import { getMaint } from '@/lib/maintenance';
export const dynamic = 'force-dynamic';
// Publik (tanpa login): dipakai middleware dan halaman /maintenance untuk mengetahui apakah mode maintenance aktif.
export async function GET() {
  const { on, message, eta, since } = await getMaint();
  return NextResponse.json({ on, message, eta, since }, { headers: { 'Cache-Control': 'no-store' } });
}
