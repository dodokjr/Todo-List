'use client';
import { useEffect, useState } from 'react';
import { FiMoon, FiSun } from 'react-icons/fi';
import { toggleTheme } from '@/lib/theme';

export default function ThemeToggle() {
  const [d, setD] = useState(false);
  useEffect(() => {
    const sync = () => setD(document.documentElement.classList.contains('dark'));
    sync();
    window.addEventListener('tf-theme', sync); // ikut berubah bila tema diganti dari tempat lain
    return () => window.removeEventListener('tf-theme', sync);
  }, []);
  return (
    <button type="button" onClick={() => setD(toggleTheme())} aria-label="Ganti tema gelap atau terang" className="rounded-lg p-2 hover:bg-ink/10">
      {d ? <FiSun /> : <FiMoon />}
    </button>
  );
}
