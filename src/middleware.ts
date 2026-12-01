import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { trustedOrigin } from '@/lib/auth-origin';

export async function middleware(req: NextRequest) {
  let origin: string;
  try { origin = trustedOrigin(req.headers); }
  catch { return NextResponse.json({error:'Unrecognized application host. Set AUTH_PUBLIC_ORIGIN or use localhost.'}, {status:400}); }
  if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) return NextResponse.next();
  const protectedRoots = ['/dashboard','/profile','/analytics','/history','/library','/notes','/planner','/flashcards','/quiz-session','/tutor','/summarizer','/code-wiz','/interactive-tutor','/ask-mr-know','/settings','/contents','/knowledge-base','/code-with-me','/live-tutor','/mock-interview','/quiz-from-kb','/api/ai'];
  const protectedRequest = req.headers.has('next-action') || protectedRoots.some(root => req.nextUrl.pathname === root || req.nextUrl.pathname.startsWith(root + '/'));
  if (!protectedRequest) return NextResponse.next();
  const token = process.env.AUTH_SECRET ? await getToken({req, secret:process.env.AUTH_SECRET, secureCookie:true}) : null;
  if (token?.sub?.startsWith('google_')) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/')) return NextResponse.json({error:'Sign in with Google to continue.'}, {status:401});
  const login = new URL('/login', origin);
  login.searchParams.set('callbackUrl', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
}
export const config = {matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']};
