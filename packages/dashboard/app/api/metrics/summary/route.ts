import { proxyBackend } from '@/lib/server-api';

export function GET() {
  return proxyBackend('/v1/metrics/summary');
}
