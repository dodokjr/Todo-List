// Satu sumber kebenaran untuk tema. Aman diimpor di client; tidak punya dependensi lain.
// Mode: 'light' | 'dark' | 'system'. 'system' = tidak ada nilai tersimpan, ikuti pengaturan OS.
export type Mode = 'light' | 'dark' | 'system';
export const THEME_KEY = 'theme';

export const getMode = (): Mode => {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch { return 'system'; }
};

export const isDark = (mode: Mode = getMode()): boolean =>
  mode === 'dark' || (mode === 'system' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);

export function applyTheme(mode: Mode, persist = true): boolean {
  const dark = isDark(mode);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]:not([media])') as HTMLMetaElement | null;
  if (meta) meta.content = dark ? '#080d18' : '#f6f7f4';
  if (persist) {
    try {
      if (mode === 'system') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, mode);
    } catch {}
  }
  window.dispatchEvent(new Event('tf-theme'));
  return dark;
}

// Balik terang <-> gelap (hasilnya disimpan eksplisit). Mengembalikan true bila sekarang gelap.
export const toggleTheme = (): boolean => applyTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
