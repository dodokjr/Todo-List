// Alamat dasar aplikasi untuk tautan di email dan kalender. Urutan: APP_URL (env) > alamat permintaan (bila bukan localhost) > alamat produksi bawaan.
// Dengan begitu tautan aktivasi email tidak pernah mengarah ke http://localhost:3000, walau APP_URL belum diisi atau aplikasi dites lokal.
export const DEFAULT_APP_URL = 'https://todolistapss.vercel.app';
const clean = (u: string) => u.trim().replace(/\/+$/, '');
const isLocal = (host: string) => /^(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(host);
// host/proto opsional: dari header permintaan (x-forwarded-host / host, x-forwarded-proto)
export function appUrl(host?: string | null, proto?: string | null): string {
  const env = process.env.APP_URL; if (env && !isLocal(env.replace(/^https?:\/\//i, ''))) return clean(env);
  if (host && !isLocal(host)) return `${proto || 'https'}://${host}`;
  return DEFAULT_APP_URL;
}
