'use server';

import { revalidatePath } from 'next/cache';
import { getUid } from '@/lib/auth';
import { db } from '@/lib/db';

export type ProfileState = { ok: boolean; message: string };

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const uid = await getUid();
  if (!uid) return { ok: false, message: 'Sesi berakhir. Silakan masuk lagi.' };

  const name = String(formData.get('name') ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { ok: false, message: 'Nama minimal 2 karakter.' };
  if (name.length > 40) return { ok: false, message: 'Nama maksimal 40 karakter.' };

  try {
    // ====== SESUAIKAN: nama method update user di lib/db milikmu ======
    await db.updateUser(uid, { name });
  } catch {
    return { ok: false, message: 'Gagal menyimpan. Coba lagi sebentar lagi.' };
  }

  // Segarkan nama di bottom bar
  revalidatePath('/dashboard', 'layout');
  return { ok: true, message: 'Profil tersimpan.' };
}