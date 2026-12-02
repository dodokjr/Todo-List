import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';
import { limited } from '@/lib/limit';
import { backupEnabled, backupUrl, backupWorkspace } from '@/lib/backup';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
// Cek apakah backup sudah dikonfigurasi (untuk menampilkan menu)
async function _GET(_: Request, { params }: { params: { id: string } }) {
  const u = await getUid(); if (!u || !(await db.isMember(params.id, u))) return err('Dilarang', 403);
  return NextResponse.json({ enabled: backupEnabled(), url: backupEnabled() ? backupUrl() : '' });
}
// Backup tugas folder ke Google Spreadsheet. Hanya admin folder (pemilik, untuk folder pribadi); dibatasi sekali per 30 detik.
async function _POST(_: Request, { params }: { params: { id: string } }) {
  const u = await getUid(); if (!u) return err('Belum login', 401);
  if ((await db.memberRole(params.id, u)) !== 'admin') return err('Hanya admin folder yang bisa membuat backup.', 403);
  if (!backupEnabled()) return err('Backup belum diatur. Isi GOOGLE_BACKUP_SHEET_ID di .env server.', 503);
  if (limited(`bk:${params.id}`, 1, 30000)) return err('Tunggu sebentar sebelum backup lagi.', 429);
  try { const r = await backupWorkspace(params.id); return NextResponse.json({ ...r, url: backupUrl() }); }
  catch (e: any) {
    const m = String(e?.message || '');
    if (/permission|403|caller does not have/i.test(m)) return err('Akses ditolak. Bagikan spreadsheet backup ke email service account sebagai Editor.', 502);
    if (/not found|404/i.test(m)) return err('Spreadsheet backup tidak ditemukan. Periksa GOOGLE_BACKUP_SHEET_ID.', 502);
    return err('Backup gagal. Coba lagi.', 502);
  }
}
export const GET = mon(_GET);
export const POST = mon(_POST);
