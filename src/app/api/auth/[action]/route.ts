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
import { weakPassword } from '@/lib/password';
import { captchaError } from '@/lib/captcha';
import { lockedUntil, noteUnknownEmail } from '@/lib/lock';
import { checkDev, setDevSession, DEV_COOKIE } from '@/lib/dev';
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
// Dipakai saat email tidak terdaftar, supaya lama responsnya sama dengan password salah
// Dihitung saat pertama dibutuhkan (bukan saat server start), karena bcrypt cost 12 memblokir CPU
let dummy: string | undefined;
const dummyHash = () => (dummy ??= bcrypt.hashSync('bukan-password-siapa-pun', 12));
// OTP 6 digit: disimpan sebagai hash (diikat ke email) + jumlah percobaan salah, "hash:percobaan"
const OTP_MAX_TRIES = 5;
const otpHash = (email: string, otp: string) => sha(`${email}:${otp}`);
const lockedRes = (until: number) => NextResponse.json({ error: `Browser ini dikunci sementara. Coba lagi ${Math.max(1, Math.ceil((until - Date.now()) / 60000))} menit lagi.`, lockedUntil: until }, { status: 429 });
const TOO_MANY = 'Terlalu banyak percobaan, coba lagi 15 menit lagi';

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
    const lk = lockedUntil(); if (lk) return lockedRes(lk); // browser ini sedang dikunci
    // batas per IP, lalu batas per email + IP
    if (limited(`${a}:ip:${ip}`, a === 'login' ? 30 : 10) || (email && limited(`${a}:${email}:${ip}`, a === 'forgot' ? 3 : 8))) return err(TOO_MANY, 429);
    const blocked = captchaError(req);
    if (blocked) return blocked;
  }
  if (params.action === 'verify-email' && limited(`verify-email:ip:${ip}`, 20)) return err(TOO_MANY, 429);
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
      const match = await bcrypt.compare(pw, u?.passwordHash || dummyHash());
      if (!u || !match) return err('Email atau password salah', 401);
      await setSession(u.id); return NextResponse.json({ ok: 1 });
    }
    case 'forgot': {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Format email tidak valid');
      const u = await db.userByEmail(email);
      // Email belum terdaftar: klien memindahkan pengguna ke halaman daftar (tidak ada OTP yang dikirim)
      if (!u) {
        // 2 kesempatan pertama: arahkan ke daftar. Setelah itu browser ini dikunci 10 menit (lalu 30 menit)
        const until = noteUnknownEmail(); if (until) return lockedRes(until);
        if (limited(`unknown:${ip}`, 6, 1800000)) return err(TOO_MANY, 429); // cadangan bila cookie dihapus
        return NextResponse.json({ ok: 1, exists: false });
      }
      const otp = String(randomInt(0, 1000000)).padStart(6, '0');
      await db.updateUser(u.id, { resetToken: `${otpHash(email, otp)}:0`, resetExp: Date.now() + OTP_TTL_MIN * 60000 });
      try { await sendResetOtp(email, otp); }
      catch (e) {
        console.error('[mail]', e);
        await db.updateUser(u.id, { resetToken: '', resetExp: 0 }).catch(() => {});
        return err('Gagal mengirim email. Coba lagi sebentar lagi.', 502);
      }
      return NextResponse.json({ ok: 1, exists: true });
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
    case 'verify-email': {
      // Token di tautan: "<uid>.<rahasia>"; di database hanya hash rahasia yang disimpan
      const BAD_LINK = 'Tautan aktivasi tidak valid atau sudah kedaluwarsa. Minta tautan baru dari Pengaturan.';
      const raw = String(b.token || ''); const dot = raw.indexOf('.');
      if (dot < 1 || raw.length > 200) return err(BAD_LINK);
      const uid = raw.slice(0, dot); const secret = raw.slice(dot + 1);
      const u = await db.userById(uid).catch(() => null);
      const pending = String(u?.pendingEmail || '');
      if (!u || !pending || !u.emailToken || Number(u.emailExp) < Date.now()) return err(BAD_LINK);
      const a = Buffer.from(sha(secret)); const h = Buffer.from(String(u.emailToken));
      if (a.length !== h.length || !timingSafeEqual(a, h)) return err(BAD_LINK);
      // Email itu bisa saja sudah dipakai akun lain sejak permintaan dibuat
      const other = await db.userByEmail(pending);
      if (other && other.id !== u.id) {
        await db.updateUser(u.id, { pendingEmail: '', emailToken: '', emailExp: 0 });
        return err('Email ini sudah dipakai akun lain.');
      }
      const sameBrowser = (await getUid().catch(() => null)) === u.id; // dicek SEBELUM sesi dicabut
      await db.updateUser(u.id, { email: pending, pendingEmail: '', emailToken: '', emailExp: 0, resetToken: '', resetExp: 0 }); // OTP lama ikut hangus
      await revokeSessions(u.id); // email berubah = semua sesi lama gugur
      // bila tautan dibuka di browser yang sedang masuk sebagai akun ini, sesi di browser ini diperbarui
      if (sameBrowser) await setSession(u.id);
      return NextResponse.json({ ok: 1, email: pending });
    }
  }
  return err('Tidak ditemukan', 404);
}
export const POST = mon(_POST);
