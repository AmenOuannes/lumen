import 'server-only';

const API_URL = process.env.LUMEN_API_URL ?? 'http://localhost:3001';

export async function proxyBackend(path: string): Promise<Response> {
  const apiKey = process.env.LUMEN_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: 'Dashboard API key is not configured' },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });
    const body = await response.text();

    return new Response(body, {
      status: response.status,
      headers: {
        'content-type':
          response.headers.get('content-type') ?? 'application/json',
      },
    });
  } catch {
    return Response.json({ error: 'Backend is unavailable' }, { status: 502 });
  }
}
