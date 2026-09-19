import type { NextRequest } from 'next/server';
import { proxyBackend } from '@/lib/server-api';

export function GET(request: NextRequest) {
  return proxyBackend(`/v1/events${request.nextUrl.search}`);
}
