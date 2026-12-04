// app/api/captcha/route.ts
import { createChallenge } from '@/lib/captcha';

export const dynamic = 'force-dynamic'; // jangan di-cache

export function GET() {
  return Response.json(createChallenge(), { headers: { 'Cache-Control': 'no-store' } });
}