// Suara & notifikasi perangkat. Semua nada dibuat langsung oleh WebAudio (tanpa file audio, jadi ringan).
// Pengaturan tersimpan di perangkat (localStorage) dan diubah lewat Pengaturan > Notifikasi.
export type SoundKind = 'chat' | 'soft' | 'alert' | 'deadline' | 'request';
// chat/group/friend/task/deadline: kategori mana yang boleh memunculkan alert, suara, dan notifikasi sistem (riwayat tetap mencatat semuanya).
// quiet: mode "Jangan ganggu" antara jam quietFrom dan quietTo (jam perangkat, 0-23; boleh melewati tengah malam): tanpa suara & notifikasi sistem.
export type NotifyCategory = 'chat' | 'group' | 'friend' | 'task' | 'deadline';
export type NotifyPrefs = { sound: boolean; volume: number; desktop: boolean; deadline: boolean; chat: boolean; group: boolean; friend: boolean; task: boolean; quiet: boolean; quietFrom: number; quietTo: number };
export const PREFS_KEY = 'tf-notify';
export const PREFS_EVENT = 'tf-notify-prefs';
const DEFAULTS: NotifyPrefs = { sound: true, volume: 0.7, desktop: false, deadline: true, chat: true, group: true, friend: true, task: true, quiet: false, quietFrom: 22, quietTo: 7 };

export function getPrefs(): NotifyPrefs {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return DEFAULTS; }
}
export function setPrefs(p: Partial<NotifyPrefs>) {
  const n = { ...getPrefs(), ...p };
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(n)); } catch {}
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PREFS_EVENT));
  return n;
}

export const allows = (c: NotifyCategory) => getPrefs()[c] !== false;
export function isQuiet(d = new Date()) {
  const p = getPrefs(); if (!p.quiet || p.quietFrom === p.quietTo) return false;
  const h = d.getHours(); return p.quietFrom < p.quietTo ? h >= p.quietFrom && h < p.quietTo : h >= p.quietFrom || h < p.quietTo;
}

// [frekuensi Hz, mulai (detik), lama (detik)]
const TONES: Record<SoundKind, { wave: OscillatorType; gain: number; notes: [number, number, number][] }> = {
  chat: { wave: 'sine', gain: 0.5, notes: [[880, 0, 0.14], [1320, 0.12, 0.26]] },
  soft: { wave: 'sine', gain: 0.22, notes: [[988, 0, 0.12]] },
  request: { wave: 'triangle', gain: 0.5, notes: [[660, 0, 0.12], [880, 0.12, 0.12], [1100, 0.24, 0.24]] },
  alert: { wave: 'triangle', gain: 0.55, notes: [[523, 0, 0.16], [659, 0.16, 0.16], [784, 0.32, 0.16], [1047, 0.48, 0.34]] },
  deadline: { wave: 'square', gain: 0.22, notes: [[880, 0, 0.12], [880, 0.2, 0.12], [880, 0.4, 0.12], [660, 0.62, 0.3]] },
};

let ctx: AudioContext | null = null;
const lastAt: Partial<Record<SoundKind, number>> = {};
const getCtx = () => {
  if (typeof window === 'undefined') return null;
  if (!ctx) { const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return null; try { ctx = new AC(); } catch { return null; } }
  return ctx;
};

// Browser memblokir suara sebelum ada interaksi pengguna; panggil sekali saat klik/ketik pertama.
export function unlockSound() { const c = getCtx(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }

export function playSound(kind: SoundKind, force = false) {
  const p = getPrefs(); if (!force && (!p.sound || isQuiet())) return;
  const now = Date.now(); if (!force && now - (lastAt[kind] || 0) < 700) return; // cegah bunyi beruntun saat banyak pesan masuk
  lastAt[kind] = now;
  const c = getCtx(); if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  const spec = TONES[kind]; const vol = Math.max(0, Math.min(1, p.volume)) * spec.gain; const t0 = c.currentTime + 0.02;
  for (const [f, at, len] of spec.notes) {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = spec.wave; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t0 + at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    o.connect(g); g.connect(c.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.03);
  }
  try { if (kind === 'deadline' || kind === 'alert') navigator.vibrate?.([120, 80, 120]); else if (kind !== 'soft') navigator.vibrate?.(80); } catch {}
}

// Notifikasi sistem (muncul walau tab sedang di latar belakang). Hanya bila diizinkan pengguna.
export const desktopSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export async function askDesktop(): Promise<NotificationPermission | 'unsupported'> {
  if (!desktopSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}
// Chrome Android tidak mengizinkan `new Notification()` (melempar "Illegal constructor"), jadi notifikasi ditampilkan lewat service worker
// (public/sw.js) bila ada, dan baru jatuh ke konstruktor biasa di desktop tanpa service worker. Klik membuka halaman tujuan.
export function registerSW() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  // Saat development jangan daftarkan SW: SW yang menyimpan cache membuat chunk Next.js basi
  if (process.env.NODE_ENV !== 'production') return;
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
export function notifyDesktop(title: string, body: string, tag?: string, href?: string) {
  if (!desktopSupported() || Notification.permission !== 'granted' || !getPrefs().desktop || isQuiet()) return;
  if (!document.hidden) return; // tab sedang dilihat: cukup toast + suara
  const opts: any = { body, tag, icon: '/favicon.ico', data: { href } };
  if (tag) opts.renotify = true; // pesan baru di percakapan yang sama tetap berbunyi/muncul lagi
  const plain = () => {
    try { const n = new Notification(title, opts); n.onclick = () => { window.focus(); if (href) location.assign(href); n.close(); }; setTimeout(() => n.close(), 8000); } catch {}
  };
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((reg) => (reg ? reg.showNotification(title, opts) : plain())).catch(plain);
  else plain();
}
// Tombol "Tes notifikasi" di pengaturan: tampil walau tab sedang dilihat dan walau jam Jangan ganggu
export function testDesktop() {
  if (!desktopSupported() || Notification.permission !== 'granted') return;
  const opts = { body: 'Notifikasi browser berfungsi.', icon: '/favicon.ico', tag: 'tf-test', data: { href: '/dashboard/notifikasi' } };
  const plain = () => { try { new Notification('Tes TodoFlow', opts); } catch {} };
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => (r ? r.showNotification('Tes TodoFlow', opts) : plain())).catch(plain);
  else plain();
}
