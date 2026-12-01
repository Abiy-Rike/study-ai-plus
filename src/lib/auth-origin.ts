// Only these exact origins may participate in authentication.
export function trustedOrigin(headers: Headers): string {
  const rawPublicOrigin = process.env.AUTH_PUBLIC_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:9002';
  const publicUrl = new URL(rawPublicOrigin);
  if (publicUrl.pathname !== '/') throw new Error('Untrusted authentication host');
  const publicOrigin = publicUrl.origin;
  const port = process.env.PORT || '9002';
  const localHosts = new Set(['localhost:9002', '127.0.0.1:9002', `localhost:${port}`, `127.0.0.1:${port}`]);
  const allowed = new Map([
    ['localhost:9002', 'http://localhost:9002'],
    ['127.0.0.1:9002', 'http://127.0.0.1:9002'],
    [`localhost:${port}`, `http://localhost:${port}`],
    [`127.0.0.1:${port}`, `http://127.0.0.1:${port}`],
    [publicUrl.host, publicOrigin],
  ]);
  const host = headers.get('host') || '';
  const forwarded = headers.get('x-forwarded-host');
  // A reverse proxy or tunnel may preserve its public Host or forward through local/internal loopback.
  if (forwarded && forwarded !== host) {
    const isInternalHost = localHosts.has(host) || /^(localhost|127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|0\.0\.0\.0)(:\d+)?$/.test(host);
    if (!isInternalHost || forwarded !== publicUrl.host) throw new Error('Untrusted authentication host');
  }
  const origin = allowed.get(forwarded || host);
  if (!origin || new URL(origin).pathname !== '/') throw new Error('Untrusted authentication host');
  return origin;
}

export function safeRedirect(url: string, baseUrl: string) {
  try {
    const target = new URL(url, baseUrl);
    if (target.origin === new URL(baseUrl).origin && !target.username && !target.password) return target.href;
  } catch { /* Invalid callback targets go to the dashboard. */ }
  return new URL('/dashboard', baseUrl).href;
}

// Reverse proxies may rewrite same-origin requests to the local forwarding target.
// Accept that exact rewrite only behind the configured HTTPS origin.
export function validRequestOrigin(headers: Headers, origin: string): boolean {
  const sent = headers.get('origin');
  if (!sent || sent === origin) return true;
  const host = headers.get('host');
  const port = process.env.PORT || '9002';
  const localHosts = new Set(['localhost:9002', '127.0.0.1:9002', `localhost:${port}`, `127.0.0.1:${port}`]);
  return origin.startsWith('https://') &&
    localHosts.has(host || '') &&
    headers.get('x-forwarded-host') === new URL(origin).host &&
    headers.get('x-forwarded-proto') === 'https' && sent === `http://${host}`;
}
