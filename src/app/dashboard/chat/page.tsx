import { redirect } from 'next/navigation';
import { getUid } from '@/lib/auth';
import ChatHub from '@/components/ChatHub';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Chat · TodoFlow' };

export default async function ChatPage() {
  if (!(await getUid())) redirect('/login');
  return <ChatHub />;
}
