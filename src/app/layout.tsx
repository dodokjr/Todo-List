import './globals.css';
import type { Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import OfflineNotice from '@/components/OfflineNotice';
import Toaster from '@/components/Toaster';
import GlobalRealtime from '@/components/GlobalRealtime';
import { getUid } from '@/lib/auth';

const sans = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans' });
const display = Fraunces({ subsets: ['latin'], variable: '--font-display' });

export const metadata = {
  title: 'TodoFlow: tugas pribadi dan tim dalam satu tempat',
  description: 'Papan, timeline, kalender, timer, dan checklist. Kerja sendiri atau bersama tim, real-time.',
  applicationName: 'TodoFlow',
  // Favicon otomatis diambil dari app/icon.svg
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#3c6e50',
};

const init =
  "try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}";

export default async function Root({ children }: { children: React.ReactNode }) {
  const uid = await getUid(); // hanya membaca token sesi (tanpa query database)
  return (
    <html lang="id" suppressHydrationWarning className={`${sans.variable} ${display.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: init }} />
      </head>
      <body>
        {children}
        <OfflineNotice />
        <Toaster />
        {/* Status online + alert chat real-time di semua halaman selama sudah login */}
        <GlobalRealtime initialUid={uid} />
      </body>
    </html>
  );
}