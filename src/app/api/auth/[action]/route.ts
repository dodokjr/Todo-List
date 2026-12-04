import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createHash } from 'crypto';
import bcrypt from 'bcryptjs';
import { nanoid, customAlphabet } from 'nanoid';
const tok = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);
import { db } from '@/lib/db';
import { setSession, getUid, revokeSessions } from '@/lib/auth';
import { mkWs } from '@/lib/ws';
import { sendReset } from '@/lib/mail';
import { limited } from '@/lib/limit';
import { captchaError } from '@/lib/captcha';
import { checkDev, setDevSession, DEV_COOKIE } from '@/lib/dev';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
// Dipakai saat email tidak terdaftar, supaya lama responsnya sama dengan password salah
const DUMMY_HASH = bcrypt.hashSync('bukan-password-siapa-pun', 12);
const TOO_MANY = 'Terlalu banyak percobaan, coba lagi 15 menit lagi';

// Minimal 8 karakter, ada huruf dan angka. bcrypt hanya membaca 72 byte pertama.
function weakPassword(pw: string) {
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password minimal 8 karakter, berisi huruf dan angka';
  if (Buffer.byteLength(pw) > 72) return 'Password terlalu panjang (maksimal 72 karakter)';
  return '';
}
// Tolak permintaan yang dikirim dari situs lain (CSRF)
function crossSite(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  try { return new URL(origin).host !== host; } catch { return true; }
}

async function _POST(req: Request, { params }: { params: { action: string } }) {
  if (crossSite(req)) return err('Permintaan ditolak', 403);
  const b = (await req.json().catch(() => null)) || {};
  const email = String(b.email || '').trim().toLowerCase().slice(0, 254); const pw = String(b.password || '');
  // Alamat IP dari header proxy hanya bisa dipercaya bila aplikasi berada di belakang proxy (Vercel, Nginx, dll.)
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'x';
  if (['login', 'register', 'forgot', 'reset'].includes(params.action)) {
    const a = params.action;
    // batas per IP, lalu batas per email + IP
    if (limited(`${a}:ip:${ip}`, a === 'login' ? 30 : 10) || (email && limited(`${a}:${email}:${ip}`, a === 'forgot' ? 3 : 8))) return err(TOO_MANY, 429);
    const blocked = captchaError(req);
    if (blocked) return blocked;
  }
  switch (params.action) {
    case 'logout': {
      let revoked = true;
      const uid = await getUid();
      if (uid) await revokeSessions(uid).catch((e) => { console.error('[logout]', e); revoked = false; });
      cookies().delete('s'); cookies().delete(DEV_COOKIE);
      const res = revoked ? NextResponse.json({ ok: 1 }) : err('Keluar di perangkat ini saja. Sesi di perangkat lain belum tercabut.', 500);
      // minta browser membuang cache, cookie, dan penyimpanan situs ini
      res.headers.set('Clear-Site-Data', '"cache", "cookies", "storage"');
      return res;
    }
    case 'register': {
      const name = String(b.name || '').trim().replace(/\s+/g, ' ');
      if (name.length < 2 || name.length > 40) return err('Nama harus 2 sampai 40 karakter');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Format email tidak valid');
      const weak = weakPassword(pw); if (weak) return err(weak);
      if (await db.userByEmail(email)) return err('Email sudah terdaftar');
      const id = nanoid(); await db.createUser({ id, name, email, passwordHash: await bcrypt.hash(pw, 12) });
      await mkWs(id, 'Folder Pribadi', 'personal'); await setSession(id); return NextResponse.json({ ok: 1 });
    }
    case 'login': {
      // Developer: email/username + password dari .env (DEV_USERNAME / DEV_PASSWORD) masuk ke dashboard developer
      if (checkDev(String(b.email || '').trim(), pw)) { await setDevSession(); return NextResponse.json({ ok: 1, dev: 1 }); }
      const u = await db.userByEmail(email);
      const match = await bcrypt.compare(pw, u?.passwordHash || DUMMY_HASH);
      if (!u || !match) return err('Email atau password salah', 401);
      await setSession(u.id); return NextResponse.json({ ok: 1 });
    }
    case 'forgot': {
      const u = await db.userByEmail(email); let dev: string | undefined;
      if (u) {
        const token = tok(); await db.updateUser(u.id, { resetToken: sha(token), resetExp: Date.now() + 900000 });
        const link = `${process.env.APP_URL || 'http://localhost:3000'}/reset-password?email=${encodeURIComponent(email)}&token=${token}`;
        // gagal kirim email tidak boleh membocorkan bahwa email ini terdaftar
        const sent = await sendReset(email, link, token).catch((e) => { console.error('[mail]', e); return false; });
        if (!sent && process.env.NODE_ENV === 'development') dev = token;
      }
      return NextResponse.json({ ok: 1, dev });
    }
    case 'reset': {
      const t = String(b.token || '').trim().toUpperCase(); const u = await db.userByEmail(email);
      if (!u || !t || u.resetToken !== sha(t) || Number(u.resetExp) < Date.now()) return err('Token salah atau sudah kedaluwarsa (berlaku 15 menit)');
      const weak = weakPassword(pw); if (weak) return err(weak);
      await db.updateUser(u.id, { passwordHash: await bcrypt.hash(pw, 12), resetToken: '', resetExp: 0 });
      await revokeSessions(u.id); // ganti password = semua sesi lama gugur
      return NextResponse.json({ ok: 1 });
    }
  }
  return err('Tidak ditemukan', 404);
}
export const POST = mon(_POST);
