import './globals.css';
import type { Viewport } from 'next';
import { Space_Grotesk, Plus_Jakarta_Sans } from 'next/font/google';
import OfflineNotice from '@/components/OfflineNotice';
import Toaster from '@/components/Toaster';
import GlobalRealtime from '@/components/GlobalRealtime';
import MusicLoader from '@/components/MusicLoader';
import ErrorReporter from '@/components/ErrorReporter';
import { headers } from 'next/headers';
import { getUid } from '@/lib/auth';

const sans = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans' });
const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display' });

export const metadata = {
  title: 'TodoFlow: tugas pribadi dan tim dalam satu tempat',
  description: 'Papan, timeline, kalender, timer, dan checklist. Kerja sendiri atau bersama tim, real-time.',
  applicationName: 'TodoFlow',
  // Favicon otomatis diambil dari app/icon.svg
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f7f4' },
    { media: '(prefers-color-scheme: dark)', color: '#080d18' },
  ],
  colorScheme: 'light dark',
};

// Jalan sebelum render (mencegah kedip). Urutan: pilihan tersimpan ('light'/'dark'), kalau tidak ada ikuti OS.
// Selama mode "Sistem" aktif, tema ikut berubah otomatis saat pengaturan OS berubah.
const init = `(function(){var d=document.documentElement,m=matchMedia('(prefers-color-scheme: dark)');function t(){try{var s=localStorage.getItem('theme');return s==='light'||s==='dark'?s:null}catch(e){return null}}function a(){var s=t(),k=s?s==='dark':m.matches;d.classList.toggle('dark',k);d.style.colorScheme=k?'dark':'light'}a();var f=function(){if(!t())a()};m.addEventListener?m.addEventListener('change',f):m.addListener&&m.addListener(f)})();`;

// Hanya saat development: buang service worker & cache lama (penyebab umum chunk Next.js basi dan error
// "Cannot read properties of undefined (reading 'call')"), lalu muat ulang SEKALI. Jalan sebelum React, jadi tetap
// bekerja walau aplikasi sedang crash. Tidak ikut ke build production.
const devClean = `(function(){try{var n=navigator.serviceWorker,p=[];if(n&&n.getRegistrations)p.push(n.getRegistrations().then(function(r){r.forEach(function(x){x.unregister()});return r.length}));if(window.caches)p.push(caches.keys().then(function(k){k.forEach(function(x){caches.delete(x)});return k.length}));Promise.all(p).then(function(c){var t=c.reduce(function(a,b){return a+b},0);if(t&&!sessionStorage.getItem('tf-clean')){sessionStorage.setItem('tf-clean','1');location.reload()}})}catch(e){}})();`;

export default async function Root({ children }: { children: React.ReactNode }) {
  const maint = headers().get('x-maint') === '1'; // diset middleware saat mode maintenance
  const uid = maint ? null : await getUid(); // hanya membaca token sesi (tanpa query database)
  return (
    <html lang="id" suppressHydrationWarning className={`${sans.variable} ${display.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: init }} />
        {process.env.NODE_ENV !== 'production' && <script dangerouslySetInnerHTML={{ __html: devClean }} />}
      </head>
      <body>
        {children}
        <OfflineNotice />
        <Toaster />
        {uid && <ErrorReporter />}
        {/* Status online + alert chat real-time di semua halaman selama sudah login */}
        <GlobalRealtime initialUid={uid} />
        {/* Pemutar musik: ada di root layout supaya lagu tidak berhenti saat pindah halaman. Hanya tampil jika sudah login */}
        <MusicLoader initialUid={uid} />
        <script src="https://pantauapps.vercel.app/tracker.js" data-key="pk_748c3691-67a8-435f-bfe1-3c691ef8dedc" defer></script>
      </body>
    </html>
  );
}