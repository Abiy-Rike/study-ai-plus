import { NextRequest, NextResponse } from 'next/server';
import { handlers } from '@/auth';
import { trustedOrigin, validRequestOrigin } from '@/lib/auth-origin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(req: NextRequest) {
  let origin: string;
  try { origin = trustedOrigin(req.headers); }
  catch { return NextResponse.json({error: 'This application address is not configured for Google sign-in. Set AUTH_PUBLIC_ORIGIN or use localhost.'}, {status: 400}); }
  if (req.method === 'POST' && !validRequestOrigin(req.headers, origin)) return NextResponse.json({error:'Invalid request origin'}, {status:403});
  if (process.env.AUTH_URL || process.env.NEXTAUTH_URL) return NextResponse.json({error:'Remove AUTH_URL and NEXTAUTH_URL to enable separate local and public origin callbacks.'}, {status:503});
  if (!process.env.AUTH_GOOGLE_ID || !process.env.AUTH_GOOGLE_SECRET || !process.env.AUTH_SECRET) {
    return NextResponse.json({error:'Google sign-in is not configured. Set the server OAuth environment variables and restart.'}, {status:503});
  }
  const headers = new Headers(req.headers);
  headers.set('host', new URL(origin).host);
  headers.set('x-forwarded-host', new URL(origin).host);
  headers.set('x-forwarded-proto', new URL(origin).protocol.slice(0,-1));
  const url = new URL(req.url);
  const normalized = new NextRequest(origin + url.pathname + url.search, {method:req.method, headers, body:req.method === 'POST' ? await req.text() : undefined});
  return req.method === 'POST' ? handlers.POST(normalized) : handlers.GET(normalized);
}
export {handle as GET, handle as POST};
