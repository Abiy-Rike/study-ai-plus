import NextAuth, { type NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import { saveGoogleUser } from '@/lib/auth-users';
import { safeRedirect } from '@/lib/auth-origin';

export const authConfig: NextAuthConfig = {
  trustHost: true, // Requests are allowlisted and normalized in the route wrapper.
  secret: process.env.AUTH_SECRET,
  basePath: '/api/auth',
  providers: [Google({
    clientId: process.env.AUTH_GOOGLE_ID,
    clientSecret: process.env.AUTH_GOOGLE_SECRET,
    authorization: {params: {scope: 'openid email profile'}},
    checks: ['pkce', 'state', 'nonce'],
  })],
  session: {strategy: 'jwt', maxAge: 7 * 24 * 60 * 60},
  pages: {signIn: '/login', error: '/login'},
  logger: {
    error() { console.error('Authentication failed. Check OAuth configuration and try again.'); },
    warn(code) { console.warn('Authentication warning:', code); },
  },
  callbacks: {
    async signIn({account, profile}) {
      return account?.provider === 'google' && profile?.email_verified === true && typeof profile.sub === 'string';
    },
    async jwt({token, account, profile}) {
      if (account?.provider === 'google' && profile) {
        token.sub = saveGoogleUser({sub: profile.sub!, email: profile.email!, email_verified: profile.email_verified === true, name: profile.name || undefined, picture: profile.picture as string | undefined});
      }
      return token;
    },
    async session({session, token}) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
    redirect({url, baseUrl}) { return safeRedirect(url, baseUrl); },
  },
};
export const { handlers } = NextAuth(authConfig);

