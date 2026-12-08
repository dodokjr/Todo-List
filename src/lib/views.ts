// Penghitung tampilan halaman awal. Disimpan di Firestore (dokumen stats/views), satu penulisan atomik per kunjungan.
// Bila DB_DRIVER=sheets atau Firestore tidak bisa dipakai, penghitung nonaktif dan tidak mengganggu halaman.
import { FieldValue } from 'firebase-admin/firestore';
import { fsRaw } from './db/firestore';

export type Views = { views: number; visitors: number; today: number };
const g = globalThis as any;
const ready = () => process.env.DB_DRIVER !== 'sheets' && !!process.env.FIREBASE_PROJECT_ID;
const ref = () => fsRaw().collection('stats').doc('views');
// Hari menurut waktu Jakarta (WIB), supaya "hari ini" sesuai pengguna
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests|node-fetch/i;
export const isBot = (ua: string | null) => !ua || BOT.test(ua);

export async function readViews(): Promise<Views | null> {
  if (!ready()) return null;
  const c = g.__views; if (c && Date.now() - c.at < 30000) return c.v; // cache 30 detik: hemat kuota baca
  const s = (await ref().get()).data() || {};
  const v = { views: Number(s.views) || 0, visitors: Number(s.visitors) || 0, today: Number(s[`d_${day()}`]) || 0 };
  g.__views = { at: Date.now(), v }; return v;
}

// Tambah 1 tampilan; unique = pengunjung baru (belum punya cookie). Mengembalikan angka terbaru.
export async function addView(unique: boolean): Promise<Views | null> {
  if (!ready()) return null;
  await ref().set({ views: FieldValue.increment(1), ...(unique ? { visitors: FieldValue.increment(1) } : {}), [`d_${day()}`]: FieldValue.increment(1) }, { merge: true });
  g.__views = undefined;
  return readViews();
}
