'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FiUsers, FiZap } from 'react-icons/fi';

const TABS = [
  { href: '/dashboard/chat', label: 'Teman', icon: FiUsers, match: (p: string) => p === '/dashboard/chat' },
  { href: '/dashboard/chat/ai', label: 'Chat AI', icon: FiZap, match: (p: string) => p.startsWith('/dashboard/chat/ai') },
];

export default function ChatTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Jenis chat" className="mb-3 inline-flex gap-1 rounded-2xl bg-ink/5 p-1">
      {TABS.map(({ href, label, icon: Icon, match }) => {
        const on = match(path);
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? 'page' : undefined}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition active:scale-95 ${on ? 'bg-card text-moss shadow-sm' : 'text-ink/60 hover:text-ink'}`}
          >
            <Icon size={15} />{label}
          </Link>
        );
      })}
    </nav>
  );
}