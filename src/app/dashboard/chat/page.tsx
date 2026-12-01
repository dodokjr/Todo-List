import { Suspense } from 'react';
import ChatHub from './ChatHub';

// ChatHub memakai useSearchParams (?c=<contactId>), jadi perlu Suspense
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ChatHub />
    </Suspense>
  );
}