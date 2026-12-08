import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { db } from '@/lib/db';
import { setSession, getUid, revokeSessions } from '@/lib/auth';
import { mkWs } from '@/lib/ws';
import { sendResetOtp, OTP_TTL_MIN } from '@/lib/mail';
import { limited } from '@/lib/limit';
import { captchaError } from '@/lib/captcha';
import { checkDev, setDevSession, DEV_COOKIE } from '@/lib/dev';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
// Dipakai saat email tidak terdaftar, supaya lama responsnya sama dengan password salah
const DUMMY_HASH = bcrypt.hashSync('bukan-password-siapa-pun', 12);
// OTP 6 digit: disimpan sebagai hash (diikat ke email) + jumlah percobaan salah, "hash:percobaan"
const OTP_MAX_TRIES = 5;
const otpHash = (email: string, otp: string) => sha(`${email}:${otp}`);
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
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Format email tidak valid');
      const u = await db.userByEmail(email);
      if (u) {
        const otp = String(randomInt(0, 1000000)).padStart(6, '0');
        await db.updateUser(u.id, { resetToken: `${otpHash(email, otp)}:0`, resetExp: Date.now() + OTP_TTL_MIN * 60000 });
        // gagal kirim email tidak boleh membocorkan bahwa email ini terdaftar
        await sendResetOtp(email, otp).catch((e) => { console.error('[mail]', e); return false; });
      }
      return NextResponse.json({ ok: 1 });
    }
    case 'reset': {
      const otp = String(b.token || '').replace(/\s/g, ''); const u = await db.userByEmail(email);
      const BAD = `Kode OTP salah atau sudah kedaluwarsa (berlaku ${OTP_TTL_MIN} menit)`;
      const [hash = '', tries = '0'] = String(u?.resetToken || '').split(':');
      if (!u || !hash || Number(u.resetExp) < Date.now() || Number(tries) >= OTP_MAX_TRIES) return err(BAD);
      const a = Buffer.from(otpHash(email, otp)); const h = Buffer.from(hash);
      if (!/^\d{6}$/.test(otp) || a.length !== h.length || !timingSafeEqual(a, h)) {
        const n = Number(tries) + 1; // hitung percobaan salah; setelah 5x kode hangus dan harus minta ulang
        await db.updateUser(u.id, n >= OTP_MAX_TRIES ? { resetToken: '', resetExp: 0 } : { resetToken: `${hash}:${n}` });
        return err(n >= OTP_MAX_TRIES ? 'Terlalu banyak kode salah. Minta kode OTP baru.' : BAD);
      }
      const weak = weakPassword(pw); if (weak) return err(weak);
      await db.updateUser(u.id, { passwordHash: await bcrypt.hash(pw, 12), resetToken: '', resetExp: 0 });
      await revokeSessions(u.id); // ganti password = semua sesi lama gugur
      return NextResponse.json({ ok: 1 });
    }
  }
  return err('Tidak ditemukan', 404);
}
export const POST = mon(_POST);
