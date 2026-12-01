// Only these exact origins may participate in authentication.
export function trustedOrigin(headers: Headers): string {
  const publicOrigin = process.env.AUTH_PUBLIC_ORIGIN || 'https://bq8wt13n-9002.eun1.devtunnels.ms';
  const allowed = new Map([
    ['localhost:9002', 'http://localhost:9002'],
    ['127.0.0.1:9002', 'http://127.0.0.1:9002'],
    [new URL(publicOrigin).host, publicOrigin],
  ]);
  const host = headers.get('host') || '';
  const forwarded = headers.get('x-forwarded-host');
  // A tunnel may preserve its public Host or forward through local loopback.
  if (forwarded && forwarded !== host) {
    if (!['localhost:9002', '127.0.0.1:9002'].includes(host) || forwarded !== new URL(publicOrigin).host) throw new Error('Untrusted authentication host');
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

// VS Code rewrites same-tunnel Origin to the local forwarding target.
// Accept that exact rewrite only behind the configured HTTPS tunnel.
export function validRequestOrigin(headers: Headers, origin: string): boolean {
  const sent = headers.get('origin');
  if (!sent || sent === origin) return true;
  const host = headers.get('host');
  return origin.startsWith('https://') &&
    ['localhost:9002', '127.0.0.1:9002'].includes(host || '') &&
    headers.get('x-forwarded-host') === new URL(origin).host &&
    headers.get('x-forwarded-proto') === 'https' && sent === `http://${host}`;
}
