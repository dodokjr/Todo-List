'use server';

import { revalidatePath } from 'next/cache';
import { createHash, randomBytes } from 'crypto';
import { headers } from 'next/headers';
import bcrypt from 'bcryptjs';
import { getUid, revokeSessions, setSession } from '@/lib/auth';
import { limited } from '@/lib/limit';
import { weakPassword } from '@/lib/password';
import { checkDev } from '@/lib/dev';
import { db } from '@/lib/db';
import { sendEmailVerification, EMAIL_LINK_TTL_MIN } from '@/lib/mail';

export type ProfileState = { ok: boolean; message: string };

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const uid = await getUid();
  if (!uid) return { ok: false, message: 'Sesi berakhir. Silakan masuk lagi.' };

  const name = String(formData.get('name') ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { ok: false, message: 'Nama minimal 2 karakter.' };
  if (name.length > 40) return { ok: false, message: 'Nama maksimal 40 karakter.' };

  try {
    await db.updateUser(uid, { name });
  } catch {
    return { ok: false, message: 'Gagal menyimpan. Coba lagi sebentar lagi.' };
  }

  // Segarkan nama di bottom bar
  revalidatePath('/dashboard', 'layout');
  return { ok: true, message: 'Profil tersimpan.' };
}

// Perubahan sensitif wajib memasukkan password saat ini, supaya perangkat yang tertinggal login tidak bisa mengambil alih akun
async function verified(formData: FormData) {
  const uid = await getUid();
  if (!uid) return { error: 'Sesi berakhir. Silakan masuk lagi.' };
  if (limited(`akun:${uid}`, 8)) return { error: 'Terlalu banyak percobaan, coba lagi 15 menit lagi.' };
  const user = await db.userById(uid);
  if (!user || !(await bcrypt.compare(String(formData.get('current') ?? ''), user.passwordHash))) return { error: 'Password saat ini salah.' };
  return { user };
}

// Keluarkan perangkat lain, perangkat ini tetap masuk
async function renewSession(uid: string) {
  await revokeSessions(uid);
  await setSession(uid);
}

// Alamat dasar untuk tautan di email: APP_URL bila diisi, kalau tidak dari header permintaan
function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  const h = headers(); const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  return `${h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
}

// Email BARU belum dipakai: kirim tautan aktivasi ke alamat itu. Email lama tetap berlaku sampai tautan diklik
// (halaman /verify-email, aksi API "verify-email").
export async function changeEmail(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Format email tidak valid.' };
  try {
    const { user, error } = await verified(formData);
    if (!user) return { ok: false, message: error! };
    if (email === user.email) return { ok: false, message: 'Itu sudah email kamu sekarang.' };
    if (await db.userByEmail(email) || checkDev(email, String(formData.get('current')))) return { ok: false, message: 'Email tidak bisa dipakai.' };
    // jangan jadikan fitur ini alat kirim email ke alamat orang lain
    if (limited(`ganti-email:${email}`, 3)) return { ok: false, message: 'Terlalu banyak permintaan ke email itu, coba lagi 15 menit lagi.' };

    const secret = randomBytes(24).toString('base64url');
    await db.updateUser(user.id, { pendingEmail: email, emailToken: createHash('sha256').update(secret).digest('hex'), emailExp: Date.now() + EMAIL_LINK_TTL_MIN * 60000 });
    try {
      await sendEmailVerification(email, user.name, `${baseUrl()}/verify-email?token=${encodeURIComponent(`${user.id}.${secret}`)}`);
    } catch (e) {
      console.error('[ganti-email:kirim]', e);
      await db.updateUser(user.id, { pendingEmail: '', emailToken: '', emailExp: 0 }).catch(() => {});
      return { ok: false, message: 'Gagal mengirim email aktivasi. Periksa alamatnya lalu coba lagi.' };
    }
  } catch (e) {
    console.error('[ganti-email]', e);
    return { ok: false, message: 'Gagal menyimpan. Coba lagi sebentar lagi.' };
  }
  revalidatePath('/dashboard/pengaturan');
  return { ok: true, message: `Tautan aktivasi dikirim ke ${email}. Buka email itu dan klik tautannya dalam ${EMAIL_LINK_TTL_MIN} menit. Sampai aktif, kamu tetap masuk dengan email lama.` };
}

// Batalkan permintaan ganti email yang belum diaktifkan
export async function cancelEmailChange(): Promise<ProfileState> {
  const uid = await getUid();
  if (!uid) return { ok: false, message: 'Sesi berakhir. Silakan masuk lagi.' };
  try { await db.updateUser(uid, { pendingEmail: '', emailToken: '', emailExp: 0 }); }
  catch { return { ok: false, message: 'Gagal membatalkan. Coba lagi sebentar lagi.' }; }
  revalidatePath('/dashboard/pengaturan');
  return { ok: true, message: 'Permintaan ganti email dibatalkan.' };
}

export async function changePassword(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const next = String(formData.get('password') ?? '');
  const weak = weakPassword(next);
  if (weak) return { ok: false, message: weak };
  if (next !== String(formData.get('confirm') ?? '')) return { ok: false, message: 'Konfirmasi password tidak sama.' };
  if (next === String(formData.get('current') ?? '')) return { ok: false, message: 'Password baru harus berbeda dari yang lama.' };
  try {
    const { user, error } = await verified(formData);
    if (!user) return { ok: false, message: error! };
    await db.updateUser(user.id, { passwordHash: await bcrypt.hash(next, 12), resetToken: '', resetExp: 0 });
    await renewSession(user.id);
  } catch (e) {
    console.error('[ganti-password]', e);
    return { ok: false, message: 'Gagal menyimpan. Coba lagi sebentar lagi.' };
  }
  return { ok: true, message: 'Password diganti. Perangkat lain sudah dikeluarkan.' };
}
